// Lets a subagent run only shell commands that read. Anything it doesn't recognize is refused.
import { json } from 'node:stream/consumers'

const READERS = new Set(['cat', 'cd', 'cut', 'diff', 'echo', 'grep', 'head', 'ls', 'nl', 'pwd', 'tail', 'tr', 'wc'])
const GIT_READERS = new Set([
  'blame',
  'cat-file',
  'describe',
  'diff',
  'grep',
  'log',
  'ls-files',
  'ls-tree',
  'merge-base',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'status',
])
const BRANCH_LISTING = /^(-a|-r|-v|-vv|--all|--remotes|--verbose|--show-current)$/

// The parts of a command that are safe to read literally. Redirects to files, substitutions, brace
// lists, subshells, background jobs and comments match none of them. \x60 is a backtick
const TOKEN = new RegExp(
  [
    String.raw`(?<discard>(?:[12&]?>[ \t]*/dev/null|[12]?>&[12])(?=[\s;|&]|$))`,
    String.raw`(?<space>[ \t]+)`,
    String.raw`(?<separator>&&|\|\|?|;|\n)`,
    String.raw`'(?<single>[^']*)'`,
    String.raw`"(?<double>(?:[^"\\$\x60]|\\[^\n]|\$(?![({[]))*)"`,
    String.raw`\\(?<escaped>[^\n])`,
    String.raw`(?<plain>[^\s'"\\$\x60;&|<>(){}#]+|\$(?![({['"])|\{(?![^}]*\.\.)[^\s'"\\$\x60;&|<>(){},]*\}|(?<=[^\s;&|])#)`,
  ].join('|'),
  'y',
)

function textOf({ single, double, escaped, plain }) {
  return single ?? double?.replace(/\\([\\$`"])/g, '$1') ?? escaped ?? plain
}

// Splits a command line into commands, each a list of words, or returns null if any part isn't understood
function parse(line) {
  const commands = [[]]
  let inWord = false
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < line.length) {
    const groups = TOKEN.exec(line)?.groups
    if (!groups) return null
    const text = textOf(groups)
    if (groups.separator) commands.push([])
    const words = commands.at(-1)
    if (text !== undefined) words.push(inWord ? words.pop() + text : text)
    inWord = text !== undefined
  }
  return commands.filter((words) => words.length > 0)
}

function gitOnlyReads(words) {
  const [subcommand, ...args] = words[0] === '--no-pager' ? words.slice(1) : words
  if (subcommand === 'branch') return args.every((arg) => BRANCH_LISTING.test(arg))
  // --output writes a file, and git also accepts it shortened
  if (!GIT_READERS.has(subcommand) || args.some((arg) => arg.startsWith('--ou'))) return false
  // git grep -O opens the matches in any program it's given
  return subcommand !== 'grep' || !args.some((arg) => /^(--op|-[a-zA-Z]*O)/.test(arg))
}

function onlyReads([program, ...args]) {
  return program === 'git' ? gitOnlyReads(args) : READERS.has(program)
}

const { tool_input: input } = await json(process.stdin)
const commands = parse(input.command)
if (!commands?.length || !commands.every(onlyReads)) {
  console.error(
    `Refused: this agent only runs commands that read. Use git (${[...GIT_READERS].join(', ')}) or ${[...READERS].join(', ')}, joined with | or &&, on one line, with no redirects or substitutions. Don't try another way to change something.`,
  )
  process.exitCode = 2
}
