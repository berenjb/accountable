import { execFileSync, spawn, type ChildProcess } from 'node:child_process'
import { join } from 'node:path'
import { test as base, expect, type APIRequestContext, type Page } from '@playwright/test'

// Two runs at the same time need a different E2E_SLOT each, for ports and databases of their own
const SLOT = Number(process.env.E2E_SLOT ?? 0)
export const WEB_PORT = 5273 + SLOT
export const API_PORT = 8100 + SLOT
export const ROOT = join(import.meta.dirname, '..')
export const testDatabase = (name: string) => join(ROOT, 'tmp', `${name}-${SLOT}.db`)
export const DB_PATH = testDatabase('e2e')

/** Fills a test database with the sample data, or the large data set. */
export function resetData({ large = false, database = DB_PATH } = {}) {
  if (!database.startsWith(join(ROOT, 'tmp'))) throw new Error('Tests may only reset databases in tmp/')
  execFileSync('uv', ['run', '--frozen', 'python', '-m', 'app.crm.sample_data', ...(large ? ['--large'] : [])], {
    cwd: join(ROOT, 'backend'),
    env: { ...process.env, ACCOUNTABLE_DB_PATH: database },
  })
}

/** Every test fails if the browser's console shows an error. */
export const test = base.extend<{ quietConsole: void }>({
  quietConsole: [
    async ({ page }, use) => {
      const errors: string[] = []
      page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
      page.on('pageerror', (error) => errors.push(error.message))
      await use()
      expect(errors, 'errors in the browser console').toEqual([])
    },
    { auto: true },
  ],
})

export { expect }

/** Adds a record directly, for tests that need one with known values. */
export async function add(request: APIRequestContext, kind: string, values: object): Promise<{ id: number }> {
  const response = await request.post(`/api/${kind}`, { data: values })
  expect(response.ok(), await response.text()).toBe(true)
  return response.json()
}

/** A date counted from today, as date fields write it */
export function days(count: number): string {
  const date = new Date()
  date.setDate(date.getDate() + count)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export const longDate = (iso: string) =>
  new Date(`${iso}T12:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })

export const money = (dollars: number) => `$${Math.round(dollars).toLocaleString('en-US')}`

/** The first cell of every row in a table */
export const firstColumn = (page: Page) => page.locator('tbody tr td:first-child')

export async function chooseFromRowMenu(page: Page, name: string, action: 'Edit' | 'Delete') {
  await page.getByRole('button', { name: `Actions for ${name}` }).click()
  await page.getByRole('menuitem', { name: action }).click()
}

/** Searches in one of the pickers in a form, and picks the match. */
export async function pick(page: Page, label: string, text: string) {
  await page.getByLabel(label).click()
  await page.getByRole('combobox', { name: 'Search' }).fill(text)
  await page.getByRole('option', { name: text }).click()
}

export async function choose(page: Page, label: string, option: string) {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

/** Runs the dev command the way a person would, on ports and a database of its own. */
export async function startApp(database: string, { webPort = WEB_PORT + 20, apiPort = API_PORT + 20 } = {}) {
  const app: ChildProcess = spawn(process.execPath, [join(ROOT, 'scripts', 'dev.mjs')], {
    env: {
      ...process.env,
      ACCOUNTABLE_DB_PATH: database,
      ACCOUNTABLE_PORT: String(webPort),
      ACCOUNTABLE_API_PORT: String(apiPort),
      ACCOUNTABLE_NO_OPEN: '1',
    },
  })
  let output = ''
  app.stdout!.on('data', (text) => (output += text))
  app.stderr!.on('data', (text) => (output += text))
  const ended = new Promise<number | null>((resolve) => app.once('exit', resolve))
  const ready = expect.poll(() => output, { timeout: 25_000 }).toContain('Accountable is running at')
  await Promise.race([ready, ended])
  return {
    address: `http://localhost:${webPort}`,
    output: () => output,
    ended,
    stop: () => {
      app.kill('SIGINT')
      return ended
    },
  }
}
