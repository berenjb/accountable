import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import { fakeApi, makeEntry, open } from '@/test-utils'
import type { Dashboard } from './api'

const user = userEvent.setup({ pointerEventsCheck: 0 })

/** July 2025 to June 2026 */
const months = Array.from({ length: 12 }, (_, index) => ({
  month: new Date(Date.UTC(2025, 6 + index, 1)).toISOString().slice(0, 10),
  value: 10_000 * (index + 1),
  count: index + 1,
}))
const dashboard: Dashboard = {
  months,
  open: { count: 1, value: 84_250, expected: 1_250_000 },
  funnel: [
    { stage: 'New', value: 200_000, count: 8 },
    { stage: 'Won', value: 50_000, count: 1 },
  ],
  follow_ups: {
    overdue: [makeEntry(1, { follow_up_date: '2026-01-01' }), makeEntry(2, { follow_up_date: '2026-01-02' })],
    today: [makeEntry(3, { follow_up_date: '2026-06-01' })],
    next: [],
  },
  recent: [makeEntry(4, { kind: 'Email', description: 'Sent the quote' })],
}

beforeEach(() => {
  // jsdom has no layout, and the charts draw nothing without a size
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(600)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(200)
})

async function openDashboard(changes: Partial<Dashboard> = {}) {
  fakeApi({ 'GET /dashboard': () => ({ body: { ...dashboard, ...changes } }) })
  open('/')
  await screen.findByRole('group', { name: 'Won this month' })
}
const part = (name: string) => within(screen.getByRole('region', { name }))
const chart = (name: RegExp) => screen.getByRole('img', { name })

test('the main figures are short, with the exact amount on hover', async () => {
  await openDashboard()
  const won = screen.getByRole('group', { name: 'Won this month' })
  expect(won).toHaveTextContent('$120K')
  expect(won).toHaveTextContent('12 deals')
  expect(won).toHaveTextContent('$10K more than May')
  const pipeline = screen.getByRole('group', { name: 'Open pipeline' })
  expect(pipeline).toHaveTextContent('1 open deal')
  expect(within(pipeline).getByTitle('$84,250')).toHaveTextContent('$84K')
  expect(screen.getByRole('group', { name: 'Expected revenue' })).toHaveTextContent('$1.3M')
  const followUps = screen.getByRole('group', { name: 'Follow-ups' })
  for (const text of ['3', '2 overdue', '1 today']) expect(within(followUps).getByText(text)).toBeVisible()
})

test('the charts can be read as text, and say that this month is not over', async () => {
  await openDashboard()
  const revenue = chart(/^Revenue won each month/)
  expect(revenue).toHaveAccessibleName(expect.stringContaining('July 2025: $10,000 won'))
  expect(revenue).toHaveAccessibleName(expect.stringContaining('June 2026 so far: $120,000 won'))
  expect(chart(/^Deals won each month/)).toHaveAccessibleName(expect.stringContaining('July 2025: 1 deal won'))
})

test('the charts draw their axes and label this month', async () => {
  await openDashboard()
  const revenue = within(chart(/^Revenue won each month/))
  expect(await revenue.findByText('$50K')).toBeInTheDocument()
  expect(revenue.getByText('$120K').parentElement).toHaveTextContent('$120K so far')
  const deals = within(chart(/^Deals won each month/))
  expect(deals.getByText('Jul')).toBeInTheDocument()
  expect(deals.getByText('Jun')).toBeInTheDocument()
})

test.each([0, 10_000, 30_000, 109_000])(
  'the label for this month is under the line, inside the chart, when revenue falls to %i',
  async (value) => {
    await openDashboard({ months: [...months.slice(0, 11), { ...months[11], value }] })
    const revenue = chart(/^Revenue won each month/)
    const label = (await within(revenue).findByText(/so far$/)).closest('text')!
    const point = label.parentElement!.querySelector('circle')!
    const baseline = Number(label.getAttribute('y'))
    expect(baseline - 12).toBeGreaterThan(Number(point.getAttribute('cy')) + 5)
    expect(baseline + 3).toBeLessThan(Number(revenue.querySelector('svg')!.getAttribute('height')))
  },
)

test('pointing at a month gives its exact figure', async () => {
  await openDashboard()
  const revenue = chart(/^Revenue won each month/)
  await within(revenue).findByText('$50K')
  fireEvent.mouseMove(revenue.querySelector('.recharts-wrapper')!, { clientX: 595, clientY: 100 })
  expect(await within(revenue).findByText('$120,000 won')).toBeInTheDocument()
  expect(within(revenue).getByText('June 2026 so far')).toBeInTheDocument()
})

test('the funnel gives the value and number of deals that reached each stage', async () => {
  await openDashboard()
  const [first, last] = part('Sales funnel').getAllByRole('listitem')
  expect(first).toHaveTextContent('New$200K8 deals')
  expect(last).toHaveTextContent('Won$50K1 deal')
  await user.hover(last)
  expect(await screen.findByRole('tooltip')).toHaveTextContent('$50,0001 deal reached Won')
})

test('recent activity says what happened and with whom', async () => {
  await openDashboard()
  const recent = part('Recent activity')
  expect(recent.getByRole('listitem')).toHaveTextContent('Email to Dana')
  expect(recent.getByText('Sent the quote')).toBeVisible()
  expect(recent.getByTitle('Mar 1, 2026, 9:00 AM')).toBeVisible()
})

test('a new business with no data gets a dashboard that says so', async () => {
  await openDashboard({
    months: months.map(({ month }) => ({ month, value: 0, count: 0 })),
    funnel: dashboard.funnel.map(({ stage }) => ({ stage, value: 0, count: 0 })),
    follow_ups: { overdue: [], today: [], next: [] },
    recent: [],
  })
  expect(screen.getByRole('group', { name: 'Won this month' })).toHaveTextContent('Same as May')
  expect(part('Recent activity').getByText(/Nothing yet/)).toBeVisible()
  expect(part('Follow-ups').getByText(/No follow-ups due this week/)).toBeVisible()
  expect(part('Sales funnel').getAllByRole('listitem')[0]).toHaveTextContent('New$00 deals')
})

test('a dashboard that fails can be tried again', async () => {
  let working = false
  fakeApi({
    'GET /dashboard': () => (working ? { body: dashboard } : { status: 400, body: { message: 'Not now' } }),
  })
  open('/')
  expect(await screen.findByRole('alert')).toHaveTextContent('Not now')
  working = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('group', { name: 'Won this month' })).toBeVisible()
})

test('a deal can be added from the dashboard', async () => {
  await openDashboard()
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
})
