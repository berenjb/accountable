import type { Locator, Page } from '@playwright/test'
import { expect, resetData, test } from './helpers'

const LIGHT_PAGE = 'rgb(240, 244, 245)'
const DARK_PAGE = 'rgb(4, 35, 46)'
const BLACK = 'rgb(0, 0, 0)'
const MIDNIGHT = 'rgb(7, 59, 76)'
const SEA_MIST = 'rgb(205, 216, 219)'
const ADDRESSES = [
  '/',
  '/organizations',
  '/organizations/1',
  '/contacts',
  '/contacts/1',
  '/deals',
  '/deals/1',
  '/pipeline',
  '/nowhere',
]

const toDark = (page: Page) => page.getByRole('button', { name: 'Dark mode' })
const toLight = (page: Page) => page.getByRole('button', { name: 'Light mode' })
const expectPage = (page: Page, color: string) => expect(page.locator('body')).toHaveCSS('background-color', color)
const expectBox = async (box: Locator, background: string, text: string) => {
  await expect(box).toHaveCSS('background-color', background)
  await expect(box).toHaveCSS('color', text)
}

/** Opens a page with dark mode already chosen. */
async function openDark(page: Page, address: string) {
  await page.goto(address)
  await toDark(page).click()
  await expectPage(page, DARK_PAGE)
}

test.beforeAll(() => resetData())

test('the choice of mode is remembered after a reload', async ({ page }) => {
  await page.goto('/')
  await expectPage(page, LIGHT_PAGE)
  await toDark(page).click()
  await expectPage(page, DARK_PAGE)
  await page.reload()
  await expect(toLight(page)).toBeVisible()
  await expectPage(page, DARK_PAGE)
  await toLight(page).click()
  await expectPage(page, LIGHT_PAGE)
  await page.reload()
  await expect(toDark(page)).toBeVisible()
  await expectPage(page, LIGHT_PAGE)
})

test('every page has the button and opens in dark mode', async ({ page }) => {
  await openDark(page, '/')
  for (const address of ADDRESSES) {
    await page.goto(address)
    await expect(toLight(page)).toBeInViewport()
    await expectPage(page, DARK_PAGE)
  }
})

test('dark mode stays on when moving between sections', async ({ page }) => {
  await openDark(page, '/')
  for (const name of ['Organizations', 'Contacts', 'Deals', 'Pipeline', 'Dashboard']) {
    await page.getByRole('navigation').getByRole('link', { name }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(toLight(page)).toBeVisible()
    await expectPage(page, DARK_PAGE)
  }
})

test("a dark page is dark before the app's JavaScript runs", async ({ page }) => {
  await openDark(page, '/')
  let release = () => {}
  const held = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() === 'script') await held
    await route.continue()
  })
  await page.reload({ waitUntil: 'commit' })
  await expectPage(page, DARK_PAGE)
  await expect(page.locator('#root')).toBeEmpty()
  release()
  await expect(toLight(page)).toBeVisible()
})

test('half-typed text stays when the mode changes', async ({ page }) => {
  await page.goto('/contacts')
  const search = page.getByRole('searchbox')
  await search.fill('rey')
  await toDark(page).click()
  await expectPage(page, DARK_PAGE)
  await expect(search).toHaveValue('rey')

  await page.goto('/deals/1')
  const description = page.getByLabel('Description')
  await description.fill('They asked about')
  await toLight(page).click()
  await expectPage(page, LIGHT_PAGE)
  await expect(description).toHaveValue('They asked about')
})

test('menus, dialogs and save messages use their dark colors', async ({ page }) => {
  await openDark(page, '/contacts')
  await page
    .getByRole('button', { name: /^Actions for/ })
    .first()
    .click()
  await expectBox(page.getByRole('menu'), MIDNIGHT, SEA_MIST)
  await page.getByRole('menuitem', { name: 'Edit' }).click()
  await expectBox(page.getByRole('dialog'), BLACK, SEA_MIST)
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click()
  await expectBox(page.locator('[data-sonner-toast]'), SEA_MIST, MIDNIGHT)
})

test('chart tooltips use their dark colors', async ({ page }) => {
  await openDark(page, '/')
  const chart = page.getByRole('img', { name: /Revenue won each month/ })
  const box = (await chart.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 100)
  await expectBox(chart.getByText(/\$[\d,]+ won/).locator('..'), SEA_MIST, MIDNIGHT)
})

test('with the sidebar folded, the button shows only its icon and keeps its name', async ({ page }) => {
  await page.setViewportSize({ width: 1279, height: 800 })
  await page.goto('/')
  await expect(toDark(page)).toBeInViewport({ ratio: 1 })
  await expect(toDark(page).locator('svg')).toBeVisible()
  // The name is there for screen readers, in a box one pixel wide
  await expect(toDark(page).getByText('Dark mode')).toHaveCSS('width', '1px')
  await expect(toDark(page)).toHaveAttribute('title', 'Dark mode')
  await toDark(page).click()
  await expect(toLight(page)).toHaveAttribute('title', 'Light mode')
})
