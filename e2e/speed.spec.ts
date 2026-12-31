import type { Locator, Page } from '@playwright/test'
import { expect, firstColumn, resetData, test } from './helpers'

// The target is one second on a typical laptop. GitHub's shared machines are several times slower
const LIMIT = process.env.GITHUB_ACTIONS ? 2_000 : 1_000
const PAGES: [string, (page: Page) => Locator][] = [
  ['/', (page) => page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem').first()],
  ['/organizations', (page) => firstColumn(page).first().getByRole('link')],
  ['/contacts', (page) => firstColumn(page).first().getByRole('link')],
  ['/deals', (page) => firstColumn(page).first().getByRole('link')],
  ['/pipeline', (page) => page.locator('li h3').first()],
  ['/organizations/1', (page) => page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem').first()],
  ['/contacts/1', (page) => page.getByRole('region', { name: 'Details' }).getByText('Job title')],
  ['/deals/1', (page) => page.getByRole('region', { name: 'Details' }).getByText('Probability')],
]

async function time(what: string, act: () => Promise<unknown>) {
  const start = performance.now()
  await act()
  const took = Math.round(performance.now() - start)
  console.log(`    ${String(took).padStart(4)} ms  ${what}`)
  expect.soft(took, what).toBeLessThan(LIMIT)
}

test.beforeAll(() => resetData({ large: true }))
test.afterAll(() => resetData())

test('every page opens within the limit with the large data set', async ({ page }) => {
  // The development server prepares files the first time they are asked for
  await page.goto('/')
  await page.waitForLoadState('networkidle')
  for (const [address, content] of PAGES) {
    await time(`open ${address}`, async () => {
      await page.goto(address)
      await content(page).waitFor()
    })
  }
})

test('every search, sort and page change is within the limit', async ({ page }) => {
  for (const [table, text] of [
    ['organizations', 'ash'],
    ['contacts', 'reyes'],
    ['deals', 'renewal'],
  ]) {
    await page.goto(`/${table}`)
    const range = page.getByTestId('range')
    await expect(range).toHaveText(/^1-25 of/)
    const answered = () => page.waitForResponse((response) => response.url().includes(`/api/${table}?`))

    const headings = await page.locator('thead th button').allTextContents()
    for (const heading of headings) {
      await time(`${table}: sort by ${heading}`, async () => {
        const answer = answered()
        await page.locator('thead').getByRole('button', { name: heading }).click()
        await answer
        await expect(page.locator('table[aria-busy=false]')).toBeVisible()
      })
    }
    await time(`${table}: next page`, async () => {
      await page.getByRole('button', { name: 'Next page' }).click()
      await expect(range).toHaveText(/^26-50 of/)
    })
    await time(`${table}: search`, async () => {
      const answer = answered()
      await page.getByRole('searchbox').fill(text)
      await answer
      await expect(range).toHaveText(/^1-/)
    })
  }
})
