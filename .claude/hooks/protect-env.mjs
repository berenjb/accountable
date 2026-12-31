// Stops Claude from changing a .env file, with its file tools or with a shell command that names one.
import { realpathSync } from 'node:fs'
import { basename } from 'node:path'
import { json } from 'node:stream/consumers'

const ENV_NAME = String.raw`(?<![\w.-])\.env(?![\w.-])`
const NAMES_ENV = new RegExp(ENV_NAME, 'i')
const REDIRECTS_TO_ENV = new RegExp(String.raw`>[>|]?\s*[^\s;&|<>]*${ENV_NAME}`, 'i')
const CAN_WRITE =
  /(^|[\s;&|(/])(tee|cp|mv|rm|ln|dd|touch|truncate|install|unlink|shred|rsync|chmod|chown|patch|ed|ex|vim?|nano|node|python[\d.]*|perl|ruby|sed\s.*(-\w*i\S*|--in-place\S*))(?=\s|$)/m

function isEnvFile(path) {
  const names = [basename(path)]
  try {
    names.push(basename(realpathSync(path)))
  } catch {
    // The file doesn't exist yet, so it can't be a link to .env
  }
  return names.some((name) => name.toLowerCase() === '.env')
}

function changesEnv({ file_path: file, notebook_path: notebook, command }) {
  if (command) return REDIRECTS_TO_ENV.test(command) || (NAMES_ENV.test(command) && CAN_WRITE.test(command))
  return isEnvFile(file ?? notebook ?? '')
}

const { tool_input: input } = await json(process.stdin)
if (changesEnv(input)) {
  console.error(
    '.env holds secrets, and only the owner edits it. Tell them what to change, and do not try another way.',
  )
  process.exitCode = 2
}
