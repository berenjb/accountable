// Runs the quick checks when Claude finishes a turn, and sends a failure back to be fixed, once.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { json } from 'node:stream/consumers'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const MAX_LENGTH = 8000

// Each check's output starts with "=== its name ===", and the summary comes last
function failuresIn(output) {
  const sections = output.split(/^(?==== .+ ===$)/m)
  const summary = sections.at(-1)
  const failed = sections.filter((section) =>
    summary.includes(`FAIL  npm run ${section.match(/^=== (.+) ===/)?.[1]}\n`),
  )
  const share = Math.floor(MAX_LENGTH / Math.max(failed.length, 1))
  return [...failed.map((section) => section.slice(-share)), summary.slice(-MAX_LENGTH)].join('\n')
}

const { stop_hook_active: alreadyBlocked, background_tasks: tasks = [] } = await json(process.stdin)

// Agents still at work leave files half edited. The turn that follows their work is checked
if (tasks.some(({ type }) => type === 'subagent' || type === 'workflow')) process.exit(0)

// npm is a script on Windows, which only a shell can start. 2>&1 keeps each error beside its own check
const result = spawnSync('npm run --silent check:quick 2>&1', {
  cwd: root,
  encoding: 'utf8',
  shell: true,
  maxBuffer: Infinity,
})

if (result.status !== 0) {
  if (alreadyBlocked) {
    console.log(JSON.stringify({ systemMessage: 'npm run check:quick still fails. Run it to see why.' }))
  } else {
    console.error(`npm run check:quick failed. Fix the cause.\n\n${failuresIn(result.stdout)}`)
    process.exitCode = 2
  }
}
