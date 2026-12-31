// Starts Accountable: installs what's missing, runs both halves, then opens the browser.
// Uses only what comes with Node, so it works on a fresh copy of the repo.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, statSync } from 'node:fs'
import { connect } from 'node:net'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const windows = process.platform === 'win32'
const webPort = Number(process.env.ACCOUNTABLE_PORT ?? 5173)
const apiPort = Number(process.env.ACCOUNTABLE_API_PORT ?? 8000)
const address = `http://localhost:${webPort}`

const children = []
let stopping = false

function stop(code = 0) {
  if (stopping) return
  stopping = true
  const running = children.filter((child) => child.exitCode === null && child.signalCode === null)
  for (const child of running) {
    // Windows has no signals to pass on, so the whole process tree is stopped there
    if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'])
    else child.kill('SIGTERM')
  }
  Promise.all(running.map((child) => new Promise((done) => child.once('exit', done)))).then(() => process.exit(code))
  setTimeout(() => process.exit(code), 5000).unref()
}

function fail(message) {
  console.error(`\n${message}\n`)
  stop(1)
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.error?.code === 'ENOENT') {
    console.error(`\n"${command}" isn't installed. docs/STATUS.md explains the first-time setup.\n`)
    process.exit(1)
  }
  if (result.status !== 0) {
    console.error('\nThe packages could not be installed. The first start needs an internet connection.\n')
    process.exit(1)
  }
}

function installPackages() {
  const installed = join(root, 'node_modules', '.package-lock.json')
  const wanted = join(root, 'package-lock.json')
  if (!existsSync(installed) || statSync(installed).mtimeMs < statSync(wanted).mtimeMs) {
    console.log('Installing packages. This can take a minute the first time.')
    // npm is a script on Windows, so it is run through Node, the same way on every system
    if (process.env.npm_execpath)
      run(process.execPath, [process.env.npm_execpath, 'install', '--no-audit', '--no-fund'])
    else run('npm', ['install', '--no-audit', '--no-fund'])
  }
  run('uv', ['sync', '--frozen', '--quiet'])
}

function answers(host, port) {
  return new Promise((resolve) => {
    const socket = connect({ host, port })
    const finish = (result) => {
      socket.destroy()
      resolve(result)
    }
    socket.setTimeout(1000, () => finish(false))
    socket.once('connect', () => finish(true))
    socket.once('error', () => finish(false))
  })
}

async function checkPort(port) {
  if ((await answers('127.0.0.1', port)) || (await answers('::1', port))) {
    console.error(`\nPort ${port} is already in use. Accountable may already be running at ${address}.`)
    console.error('Close the program that is using the port, then try again.\n')
    process.exit(1)
  }
}

function start(name, command, args) {
  const child = spawn(command, args, {
    cwd: root,
    stdio: ['ignore', 'inherit', 'inherit'],
    env: { ...process.env, ACCOUNTABLE_PORT: String(webPort), ACCOUNTABLE_API_PORT: String(apiPort) },
  })
  child.once('error', (error) => fail(`The ${name} could not start: ${error.message}`))
  child.once('exit', () => {
    if (!stopping) fail(`The ${name} stopped. Any messages above say why.`)
  })
  children.push(child)
}

async function waitFor(url) {
  const deadline = Date.now() + 60_000
  while (!stopping) {
    try {
      if ((await fetch(url)).ok) return
    } catch {
      // Not ready yet
    }
    if (Date.now() > deadline) return fail(`${url} did not respond within a minute.`)
    await new Promise((resolve) => setTimeout(resolve, 150))
  }
}

function openBrowser() {
  if (process.env.ACCOUNTABLE_NO_OPEN) return
  const [command, args] = windows
    ? ['cmd', ['/c', 'start', '', address]]
    : [process.platform === 'darwin' ? 'open' : 'xdg-open', [address]]
  // The address is printed too, so failing to open a browser is no reason to stop
  spawn(command, args, { stdio: 'ignore', detached: true })
    .on('error', () => {})
    .unref()
}

if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error(`\nAccountable needs Node 24 or later. This is Node ${process.versions.node}.\n`)
  process.exit(1)
}

for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => stop(0))

await checkPort(webPort)
await checkPort(apiPort)
installPackages()

start('backend', 'uv', [
  ...['run', '--frozen', 'uvicorn', '--app-dir', 'backend', 'app.main:app'],
  ...['--host', '127.0.0.1', '--port', String(apiPort), '--log-level', 'warning'],
])
start('frontend', process.execPath, [join('node_modules', 'vite', 'bin', 'vite.js'), 'frontend', '--logLevel', 'warn'])

await waitFor(`http://127.0.0.1:${apiPort}/api/health`)
await waitFor(`http://127.0.0.1:${webPort}/`)
if (!stopping) {
  console.log(`\nAccountable is running at ${address}\nPress Ctrl+C to stop it.\n`)
  openBrowser()
}
