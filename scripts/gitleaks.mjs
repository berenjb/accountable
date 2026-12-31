// Looks for secrets in the working files, including ones not committed yet, and in the git history.
// --staged looks only at what is about to be committed.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

function run(command, args) {
  const result = spawnSync(command, args, { cwd: root, stdio: 'inherit' })
  if (result.error?.code === 'ENOENT') {
    console.error(`\n"${command}" isn't installed, so the repo can't be checked for secrets.`)
    if (command === 'gitleaks') {
      console.error(
        'Install version 8.30 or later: "brew install gitleaks" on Mac, "winget install gitleaks" on Windows,',
      )
      console.error('or a download from https://github.com/gitleaks/gitleaks/releases for any system.')
    }
    process.exit(1)
  }
  if (result.error) throw result.error
  return result.status === 0
}

function findNoSecrets(place, source, ...options) {
  console.log(`\nChecking the ${place} for secrets`)
  // A comment in the code must not be able to hide a secret
  return run('gitleaks', [source, '.', '--redact', '--verbose', '--no-banner', '--ignore-gitleaks-allow', ...options])
}

if (process.argv.includes('--staged')) process.exit(findNoSecrets('staged changes', 'git', '--staged') ? 0 : 1)

// Secrets belong in .env only for as long as git ignores it
const envIsIgnored = run('git', ['check-ignore', '--quiet', '.env'])
if (!envIsIgnored) console.error('git does not ignore .env, so it is checked for secrets like any other file.')

const filesAreClean = findNoSecrets(
  'working files',
  'dir',
  ...(envIsIgnored ? ['--config', 'scripts/gitleaks-working-files.toml'] : []),
)
const historyIsClean = findNoSecrets('git history', 'git')
if (!filesAreClean || !historyIsClean) process.exit(1)
