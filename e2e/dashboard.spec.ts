import { add, expect, money, resetData, test } from './helpers'

type Deal = { id: number; stage: string; value: number; probability: number; close_date: string }

/** Every deal, read from the table's own address, so the figures can be worked out again here. */
async function allDeals(request: import('@playwright/test').APIRequestContext): Promise<Deal[]> {
  const response = await request.get('/api/deals?page_size=100')
  const { items, total } = await response.json()
  expect(items).toHaveLength(total)
  return items
}

const sum = (deals: Deal[], figure = (deal: Deal) => deal.value) =>
  deals.reduce((total, deal) => total + figure(deal), 0)
const isOpen = (deal: Deal) => !['Won', 'Lost'].includes(deal.stage)
const thisMonth = () => `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`

test.beforeEach(() => resetData())

test('the figures match the data', async ({ page, request }) => {
  const deals = await allDeals(request)
  const won = deals.filter((deal) => deal.stage === 'Won')
  const wonNow = won.filter((deal) => deal.close_date.startsWith(thisMonth()))
  const open = deals.filter(isOpen)
  await page.goto('/')
  const figure = (name: string) => page.getByRole('group', { name })
  await expect(figure('Won this month').locator('strong')).toHaveAttribute('title', money(sum(wonNow)))
  await expect(figure('Won this month')).toContainText(`${wonNow.length} deal`)
  await expect(figure('Open pipeline').locator('strong')).toHaveAttribute('title', money(sum(open)))
  await expect(figure('Open pipeline')).toContainText(`${open.length} open deals`)
  const expected = sum(open, (deal) => (deal.value * deal.probability) / 100)
  await expect(figure('Expected revenue').locator('strong')).toHaveAttribute('title', money(expected))

  // The sample data has every won deal in the last 12 months
  const funnel = page.getByRole('region', { name: 'Sales funnel' }).getByRole('listitem')
  await expect(funnel.first()).toContainText(`${open.length + won.length} deals`)
  await expect(funnel.last()).toContainText(`${won.length} deals`)
  await expect(page.getByRole('region', { name: 'Recent activity' }).getByRole('listitem')).toHaveCount(10)
})

test('winning a deal updates the figures and makes the contact a customer', async ({ page, request }) => {
  const acme = await add(request, 'organizations', { name: 'Acme' })
  const dana = await add(request, 'contacts', { name: 'Dana Zed', organization_id: acme.id })
  const deal = await add(request, 'deals', {
    name: 'Acme renewal',
    organization_id: acme.id,
    main_contact_id: dana.id,
    value: 1_000_000,
  })
  // Early in a month the sample data has no wins in it yet, so clear them to get the same result on any day
  const wonNow = (await allDeals(request)).filter(
    (other) => other.stage === 'Won' && other.close_date.startsWith(thisMonth()),
  )
  for (const { id } of wonNow) expect((await request.delete(`/api/deals/${id}`)).ok()).toBe(true)
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Won' }).click()
  await expect(page.getByText('Acme renewal moved to Won')).toBeVisible()

  await page.getByRole('navigation').getByRole('link', { name: 'Dashboard' }).click()
  const won = page.getByRole('group', { name: 'Won this month' })
  await expect(won.locator('strong')).toHaveAttribute('title', money(1_000_000))
  await expect(won.getByText('1 deal', { exact: true })).toBeVisible()
  const recent = page.getByRole('region', { name: 'Recent activity' })
  await expect(recent).toContainText('Became a customer when Acme renewal was won')
  await recent.getByRole('link', { name: 'Dana Zed' }).click()
  await expect(page).toHaveURL(`/contacts/${dana.id}`)
  await expect(page.getByText('Customer', { exact: true })).toBeVisible()
})

test('the charts have tooltips, and mark the current month "so far"', async ({ page }) => {
  await page.goto('/')
  const line = page.getByRole('img', { name: /Revenue won each month/ })
  await expect(line.getByText('so far')).toBeVisible()
  const box = (await line.boundingBox())!
  await page.mouse.move(box.x + box.width - 8, box.y + 100)
  await expect(line.getByText(/\$[\d,]+ won/)).toBeVisible()
  await expect(line.getByText(/\d{4} so far/)).toBeVisible()
  const bars = page.getByRole('img', { name: /Deals won each month/ })
  const barBox = (await bars.boundingBox())!
  await page.mouse.move(barBox.x + 70, barBox.y + 60)
  await expect(bars.getByText(/\d+ deals? won/)).toBeVisible()
  await page.getByRole('region', { name: 'Sales funnel' }).getByText('Proposal').hover()
  await expect(page.getByRole('tooltip')).toContainText('reached Proposal')
})

test('recent activity gives the full date on hover', async ({ page }) => {
  await page.goto('/')
  const time = page.getByRole('region', { name: 'Recent activity' }).locator('time').first()
  await expect(time).toHaveText(/ago$/)
  await expect(time).toHaveAttribute('title', /^\w{3} \d+, \d{4}, \d+:\d{2} [AP]M$/)
})
