import type { Locator, Page } from '@playwright/test'
import { add, days, expect, resetData, test } from './helpers'

const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost']
const column = (page: Page, stage: string) => page.getByRole('region', { name: stage, exact: true })
const cards = (page: Page, stage: string) => column(page, stage).locator('li h3')
const card = (page: Page, stage: string, place: number) =>
  column(page, stage).locator('li').nth(place).getByRole('button')
const everyFigure = async (page: Page) => [
  await totals(page).innerText(),
  ...(await Promise.all(STAGES.map((stage) => column(page, stage).innerText()))),
]
const totals = (page: Page) => page.locator('dl[aria-label="Open deals"]')

/**
 * Drags to a point in the target, given as a share of its height. The card is held by its middle, because the board
 * goes by where that is, and the cards' heights change with the sample data.
 */
async function drag(page: Page, from: Locator, to: Locator, height: number) {
  const start = (await from.boundingBox())!
  const end = (await to.boundingBox())!
  const middle = start.y + start.height / 2
  await page.mouse.move(start.x + 60, middle)
  await page.mouse.down()
  await page.mouse.move(start.x + 70, middle + 10, { steps: 3 })
  await page.mouse.move(end.x + 60, end.y + end.height * height, { steps: 12 })
  // The other cards make room first, as they would for a person
  await page.waitForTimeout(100)
  await page.mouse.up()
  // For a moment after a drop, dnd-kit ignores clicks so that dropping a card never opens it
  await page.waitForTimeout(80)
}

const settled = (page: Page) => page.waitForResponse((response) => response.url().endsWith('/move') && response.ok())

test.beforeEach(async ({ page }) => {
  resetData()
  await page.goto('/pipeline')
  await expect(card(page, 'New', 0)).toBeVisible()
})

test("drag to another column: it stays there, and takes the stage's probability", async ({ page }) => {
  const [name] = await cards(page, 'New').allTextContents()
  const proposal = await cards(page, 'Proposal').allTextContents()
  const saved = settled(page)
  await drag(page, card(page, 'New', 0), card(page, 'Proposal', 2), 0.2)
  const expected = [...proposal.slice(0, 2), name, ...proposal.slice(2)]
  await expect(cards(page, 'Proposal')).toHaveText(expected)
  await saved
  await page.reload()
  await expect(cards(page, 'Proposal')).toHaveText(expected)
  await page.goto(`/deals?search=${encodeURIComponent(name)}`)
  await expect(page.getByRole('row').nth(1)).toContainText('Proposal')
  await expect(page.getByRole('row').nth(1)).toContainText('50%')
})

test('drag higher and lower in the same column', async ({ page }) => {
  const [a, b, c, ...rest] = await cards(page, 'Negotiation').allTextContents()
  let saved = settled(page)
  await drag(page, card(page, 'Negotiation', 0), card(page, 'Negotiation', 2), 0.7)
  await expect(cards(page, 'Negotiation')).toHaveText([b, c, a, ...rest])
  await saved
  saved = settled(page)
  await drag(page, card(page, 'Negotiation', 1), card(page, 'Negotiation', 0), 0.2)
  await expect(cards(page, 'Negotiation')).toHaveText([c, b, a, ...rest])
  await saved
  await page.reload()
  await expect(cards(page, 'Negotiation')).toHaveText([c, b, a, ...rest])
})

test('the totals change before the save finishes, and match the saved ones', async ({ page }) => {
  let release = () => {}
  const waiting = new Promise<void>((resolve) => (release = resolve))
  await page.route('**/move', async (route) => {
    await waiting
    await route.continue()
  })
  const before = await totals(page).textContent()
  const open = await column(page, 'New').locator('li').count()
  await drag(page, card(page, 'New', 0), column(page, 'Lost').getByRole('list'), 0.95)
  await expect(column(page, 'New')).toContainText(`${open - 1} deals`)
  await expect(totals(page)).not.toHaveText(before!)
  const shown = await everyFigure(page)
  const saved = settled(page)
  release()
  await saved
  await page.reload()
  await expect(card(page, 'New', 0)).toBeVisible()
  expect(await everyFigure(page)).toEqual(shown)
})

test('several quick moves all stay', async ({ page }) => {
  for (let time = 0; time < 3; time++) await drag(page, card(page, 'New', 0), card(page, 'Negotiation', 0), 0.2)
  const shown = await cards(page, 'Negotiation').allTextContents()
  await page.waitForLoadState('networkidle')
  await page.reload()
  await expect(cards(page, 'Negotiation')).toHaveText(shown)
})

test('move with the keyboard, and Escape puts a card back', async ({ page }) => {
  const [a, b, ...rest] = await cards(page, 'New').allTextContents()
  // Each key press needs the board to have caught up with the last one
  const press = async (key: string) => {
    await page.keyboard.press(key)
    await page.waitForTimeout(80)
  }
  await card(page, 'New', 0).focus()
  for (const key of ['Space', 'ArrowDown', 'Escape']) await press(key)
  await expect(cards(page, 'New')).toHaveText([a, b, ...rest])
  let saved = settled(page)
  for (const key of ['Space', 'ArrowDown', 'Space']) await press(key)
  await expect(cards(page, 'New')).toHaveText([b, a, ...rest])
  await saved
  saved = settled(page)
  await card(page, 'New', 0).focus()
  for (const key of ['Space', 'ArrowRight', 'Space']) await press(key)
  await expect(cards(page, 'Qualified').first()).toHaveText(b)
  await saved
  await page.reload()
  await expect(cards(page, 'Qualified').first()).toHaveText(b)
  await card(page, 'New', 0).focus()
  await press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: a })).toBeVisible()
})

test('winning by dragging sets the close date to today', async ({ page }) => {
  const [name] = await cards(page, 'Negotiation').allTextContents()
  const saved = settled(page)
  await drag(page, card(page, 'Negotiation', 0), card(page, 'Won', 0), 0.2)
  await saved
  await card(page, 'Won', 0).click()
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  const today = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  await expect(page.getByRole('region', { name: 'Details' })).toContainText(today)
})

test('add a deal straight into a column', async ({ page }) => {
  await page.getByRole('button', { name: 'Add a deal in Negotiation' }).click()
  await expect(page.getByRole('combobox', { name: 'Stage' })).toHaveText('Negotiation')
  await page.getByLabel('Name').fill('Straight in')
  await page.getByLabel('Organization').click()
  await page.getByRole('option').first().click()
  await page.getByLabel('Value').fill('900')
  await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click()
  await expect(cards(page, 'Negotiation').first()).toHaveText('Straight in')
})

test('late marks, and closed deals from the last 30 days only', async ({ page, request }) => {
  const { id } = await add(request, 'organizations', { name: 'Acme' })
  const deals = [
    ['late', 'New', -1],
    ['on time', 'New', 0],
    ['won 30 days ago', 'Won', -30],
    ['won 31 days ago', 'Won', -31],
    ['lost 30 days ago', 'Lost', -30],
    ['lost 31 days ago', 'Lost', -31],
  ] as const
  for (const [name, stage, due] of deals) {
    await add(request, 'deals', { name, stage, close_date: days(due), organization_id: id, value: 1 })
  }
  await page.reload()
  await expect(card(page, 'New', 0)).not.toContainText('Late')
  await expect(card(page, 'New', 1)).toContainText('Late')
  await expect(cards(page, 'Won').first()).toHaveText('won 30 days ago')
  await expect(cards(page, 'Lost').first()).toHaveText('lost 30 days ago')
  await expect(page.getByText('31 days ago')).toHaveCount(0)
})

test('columns scroll on their own', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 })
  const list = column(page, 'New').getByRole('list')
  await list.hover()
  await page.mouse.wheel(0, 400)
  await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(100)
  expect(
    await column(page, 'Qualified')
      .getByRole('list')
      .evaluate((element) => element.scrollTop),
  ).toBe(0)
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})
