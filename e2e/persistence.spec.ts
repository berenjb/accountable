import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { add, expect, resetData, ROOT, startApp, test, testDatabase } from './helpers'

const REAL = join(ROOT, 'data', 'accountable.db')
const database = testDatabase('persistence')
// New changes go to the -wal file first, and only later to the main one
const realData = () => [REAL, `${REAL}-wal`].map((file) => (existsSync(file) ? readFileSync(file) : null))

let before: ReturnType<typeof realData>
test.beforeAll(() => {
  before = realData()
})

test('changes survive a restart, and the reset brings back the sample data', async ({ page, request }) => {
  resetData({ database })
  let app = await startApp(database)
  await page.goto(`${app.address}/organizations`)
  await page.getByRole('button', { name: 'Add organization' }).click()
  await page.getByLabel('Name').fill('Still here')
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click()
  await expect(page.getByText('Still here was added')).toBeVisible()
  await page.goto('about:blank')
  await app.stop()

  app = await startApp(database)
  await page.goto(`${app.address}/organizations?search=still`)
  await expect(page.getByRole('link', { name: 'Still here' })).toBeVisible()

  // The command itself, while the app is running
  execFileSync('npm', ['run', 'seed'], {
    cwd: ROOT, env: { ...process.env, ACCOUNTABLE_DB_PATH: database }, shell: process.platform === 'win32',
  })
  await page.reload()
  await expect(page.getByText('No organizations match "still".')).toBeVisible()
  await page.goto(`${app.address}/organizations`)
  await expect(page.getByTestId('range')).toHaveText('1-25 of 40')
  await page.goto('about:blank')
  await app.stop()
})

test('the real database is untouched', async ({ request }) => {
  await add(request, 'organizations', { name: 'Only in the test database' })
  expect(realData()).toEqual(before)
})
