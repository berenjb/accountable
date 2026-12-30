import { rmSync } from 'node:fs'
import { expect, resetData, startApp, test, testDatabase, WEB_PORT } from './helpers'

const SECTIONS = [
  { name: 'Dashboard', address: '/', shows: 'Sales funnel' },
  { name: 'Organizations', address: '/organizations', shows: 'Ardent Row Properties' },
  { name: 'Contacts', address: '/contacts', shows: 'Lead' },
  { name: 'Deals', address: '/deals', shows: 'annual plan' },
  { name: 'Pipeline', address: '/pipeline', shows: 'Negotiation' },
]

test.beforeAll(() => resetData())

test('the dev command starts both halves with sample data, says where, and stops', async ({ page, request }) => {
  const database = testDatabase('start')
  for (const end of ['', '-wal', '-shm']) rmSync(database + end, { force: true })
  const app = await startApp(database)
  expect(app.output()).toContain(`Accountable is running at ${app.address}`)
  expect((await request.get(`${app.address}/api/health`)).ok()).toBe(true)
  await page.goto(app.address)
  await expect(page.getByRole('region', { name: 'Main figures' })).toContainText('open deals')
  // Leave first: a page that loses its server logs an error
  await page.goto('about:blank')
  expect(await app.stop()).toBe(0)
  await expect(request.get(`${app.address}/api/health`)).rejects.toThrow()
})

test('a port that is in use is named', async () => {
  const app = await startApp(testDatabase('start'), { webPort: WEB_PORT })
  expect(await app.ended).toBe(1)
  expect(app.output()).toContain(`Port ${WEB_PORT} is already in use`)
})

for (const { name, address, shows } of SECTIONS) {
  test(`${name} opens with sample data`, async ({ page }) => {
    await page.goto('/deals/1')
    await page.getByRole('navigation').getByRole('link', { name }).click()
    await expect(page).toHaveURL(address)
    await expect(page).toHaveTitle(`${name} - Accountable`)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page.getByRole('main').getByText(shows).first()).toBeVisible()
    await expect(page.locator('nav [aria-current=page]')).toHaveText(name)
  })
}

test('the sidebar folds into icons below 1280px', async ({ page }) => {
  await page.goto('/')
  const sidebar = page.getByRole('complementary')
  await page.setViewportSize({ width: 1280, height: 800 })
  await expect(sidebar).toHaveCSS('width', '176px')
  await page.setViewportSize({ width: 1279, height: 800 })
  await expect(sidebar).toHaveCSS('width', '56px')
  // The links keep their names for screen readers
  await page.getByRole('link', { name: 'Contacts' }).first().click()
  await expect(page).toHaveURL('/contacts')
})
