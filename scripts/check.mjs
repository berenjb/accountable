// Runs every check, even after one fails, then sums up. --quick leaves out the end-to-end tests.
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const quick = process.argv.includes('--quick')

const scripts = [
  'check:prettier',
  'check:eslint',
  'check:ruff-format',
  'check:ruff',
  'check:tsc',
  'check:ty',
  'check:gitleaks',
  quick ? 'test:unit' : 'test',
]

function passes(script) {
  console.log(`\n=== ${script} ===`)
  // npm is a script on Windows, which only a shell can start
  return spawnSync(`npm run --silent ${script}`, { cwd: root, stdio: 'inherit', shell: true }).status === 0
}

const results = scripts.map((script) => ({ script, passed: passes(script) }))
const failed = results.filter(({ passed }) => !passed)

console.log('\n=== Summary ===')
for (const { script, passed } of results) console.log(`${passed ? 'PASS' : 'FAIL'}  npm run ${script}`)
console.log(failed.length ? `\n${failed.length} of ${results.length} checks failed.` : '\nAll checks passed.')
process.exit(failed.length ? 1 : 0)
