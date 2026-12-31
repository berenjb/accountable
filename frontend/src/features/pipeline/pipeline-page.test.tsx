import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, test, vi } from 'vitest'
import type { Deal } from '@/features/deals/api'
import { STAGES, type Stage } from '@/features/deals/stages'
import { isoDayFromToday } from '@/lib/format'
import { fakeApi, makeDeal, open } from '@/test-utils'
import { applyMove, totalsOf, type Board } from './board'

const user = userEvent.setup({ pointerEventsCheck: 0 })
const COLUMN_WIDTH = 200
const CARD_TOP = 100
const CARD_HEIGHT = 80

/** jsdom has no layout, so this lays the columns side by side with their cards one below another. */
function layOut(element: Element): DOMRect {
  const column = element.closest('section')
  if (!column) {
    // The card that follows the pointer is placed by its wrapper
    const placed = element.closest<HTMLElement>('[style*="position: fixed"]')
    return placed
      ? new DOMRect(parseFloat(placed.style.left), parseFloat(placed.style.top), COLUMN_WIDTH, CARD_HEIGHT)
      : new DOMRect(0, 0, 1200, 800)
  }
  const left = [...column.parentElement!.children].indexOf(column) * COLUMN_WIDTH
  const card = element.closest('li')
  if (!card) return new DOMRect(left, 0, COLUMN_WIDTH, 800)
  const place = [...card.parentElement!.children].indexOf(card)
  return new DOMRect(left, CARD_TOP + place * CARD_HEIGHT, COLUMN_WIDTH, CARD_HEIGHT)
}

beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return layOut(this)
  })
})

function makeBoard(extra: Partial<Record<Stage, Deal[]>> = {}): Board {
  const cards: Partial<Record<Stage, Deal[]>> = {
    New: [makeDeal(1), makeDeal(2), makeDeal(3, 'New', { late: true, main_contact_id: 5, main_contact_name: 'Dana' })],
    Qualified: [makeDeal(4, 'Qualified', { probability: 25 })],
    ...extra,
  }
  const columns = STAGES.map((stage) => ({ stage, cards: cards[stage] ?? [], ...totalsOf(cards[stage] ?? []) }))
  return { columns, open: totalsOf(columns.flatMap((column) => column.cards)) }
}

/** Opens a board that saves the moves made on it. */
async function openBoard(start = makeBoard()) {
  let saved = start
  const save = (id: number) => (body?: Record<string, unknown>) => {
    saved = applyMove(saved, { id, ...(body as { stage: Stage; before_id: number | null }) }, isoDayFromToday())
    return { body: saved }
  }
  const sent = fakeApi({
    'GET /pipeline': () => ({ body: saved }),
    'GET /deals/1': () => ({ body: makeDeal(1) }),
    'GET /deals/1/timeline': () => ({ body: { items: [], next: null } }),
    'POST /deals/1/move': save(1),
    'POST /deals/2/move': save(2),
    'POST /deals/3/move': save(3),
  })
  const router = open('/pipeline')
  await screen.findByRole('region', { name: 'New' })
  return { router, moves: () => sent.filter(({ request }) => request.endsWith('/move')) }
}

const column = (stage: Stage) => within(screen.getByRole('region', { name: stage }))
const names = (stage: Stage) =>
  column(stage)
    .queryAllByRole('heading', { level: 3, hidden: true })
    .map((name) => name.textContent)
const card = (id: number) => screen.getByRole('button', { name: new RegExp(`^Deal ${id},`) })
/** dnd-kit starts and stops listening a moment after it is told to */
const pause = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)))

async function press(code: string, key = code) {
  fireEvent.keyDown(document.activeElement!, { code, key })
  await pause()
}
async function pickUp(id: number) {
  card(id).focus()
  await press('Space', ' ')
  expect(await screen.findByText(new RegExp(`^Deal ${id} is over`))).toBeInTheDocument()
}

async function drag(id: number, to: { x: number; y: number }) {
  const from = card(id).getBoundingClientRect()
  fireEvent.mouseDown(card(id), { button: 0, clientX: from.x + 10, clientY: from.y + 10 })
  fireEvent.mouseMove(document, { clientX: from.x + 20, clientY: from.y + 20 })
  await pause()
  fireEvent.mouseMove(document, { clientX: to.x, clientY: to.y })
  await pause()
  fireEvent.mouseUp(document)
  await pause()
}
const middleOf = (stage: Stage) => (STAGES.indexOf(stage) + 0.5) * COLUMN_WIDTH

test('shows the deals in each stage with the totals', async () => {
  await openBoard()
  expect(names('New')).toEqual(['Deal 1', 'Deal 2', 'Deal 3'])
  expect(column('New').getByText('3 deals')).toBeVisible()
  expect(column('New').getByText('$3,000')).toBeVisible()
  expect(column('New').getByText('$300')).toBeVisible()
  expect(column('Won').getByText('0 deals')).toBeVisible()
  const totals = screen.getByText('Total value').closest('dl')!
  expect(totals).toHaveTextContent('Open deals4Total value$4,000Expected revenue$550')
})

test('a card shows who the deal is with, and whether it is late', async () => {
  await openBoard()
  const late = card(3)
  expect(late).toHaveAccessibleName('Deal 3, New, $1,000, late')
  for (const text of ['Acme', 'Dana', 'Late', 'Jan 1, 2099']) expect(within(late).getByText(text)).toBeVisible()
  expect(within(card(1)).getByText('No main contact')).toBeVisible()
  expect(within(card(1)).queryByText('Late')).not.toBeInTheDocument()
})

test.each(['click', 'Enter'])('%s opens a deal', async (way) => {
  const { router } = await openBoard()
  if (way === 'click') await user.click(card(1))
  else fireEvent.keyDown(card(1), { key: 'Enter', code: 'Enter' })
  await waitFor(() => expect(router.state.location.pathname).toBe('/deals/1'))
})

test('the keyboard moves a card down its column', async () => {
  const { moves } = await openBoard()
  await pickUp(1)
  await press('ArrowDown')
  await press('Space', ' ')
  await waitFor(() => expect(moves()).toHaveLength(1))
  expect(moves()[0]).toMatchObject({ request: 'POST /deals/1/move', body: { stage: 'New', before_id: 3 } })
  expect(names('New')).toEqual(['Deal 2', 'Deal 1', 'Deal 3'])
})

test('the keyboard moves a card up its column', async () => {
  const { moves } = await openBoard()
  await pickUp(3)
  await press('ArrowUp')
  await press('Space', ' ')
  await waitFor(() => expect(moves()).toHaveLength(1))
  expect(moves()[0]).toMatchObject({ request: 'POST /deals/3/move', body: { stage: 'New', before_id: 2 } })
})

test('the keyboard moves a card to the next stage, and says where it is', async () => {
  const { moves } = await openBoard()
  await pickUp(1)
  await press('ArrowRight')
  expect(await screen.findByText('Deal 1 is over Qualified.')).toBeInTheDocument()
  await press('Space', ' ')
  expect(await screen.findByText('Deal 1 was dropped in Qualified.')).toBeInTheDocument()
  await waitFor(() => expect(moves()).toHaveLength(1))
  expect(moves()[0].body).toMatchObject({ stage: 'Qualified' })
  expect(names('New')).toEqual(['Deal 2', 'Deal 3'])
  expect(names('Qualified')).toContain('Deal 1')
  expect(column('Qualified').getByText('2 deals')).toBeVisible()
})

test('the keyboard moves a card across several stages in one go', async () => {
  const { moves } = await openBoard(makeBoard({ Proposal: [makeDeal(5, 'Proposal')] }))
  await pickUp(1)
  await press('ArrowRight')
  expect(names('Qualified')).toContain('Deal 1')
  await press('ArrowRight')
  expect(names('Proposal')).toContain('Deal 1')
  await press('Space', ' ')
  await waitFor(() => expect(moves()).toHaveLength(1))
  expect(moves()[0]).toMatchObject({ request: 'POST /deals/1/move', body: { stage: 'Proposal' } })
  expect(names('Qualified')).toEqual(['Deal 4'])
})

test('Escape puts a card back, and nothing is saved', async () => {
  const { moves } = await openBoard()
  await pickUp(1)
  await press('ArrowRight')
  expect(names('Qualified')).toContain('Deal 1')
  await press('Escape')
  expect(await screen.findByText('Deal 1 was put back.')).toBeInTheDocument()
  expect(names('New')).toEqual(['Deal 1', 'Deal 2', 'Deal 3'])
  expect(moves()).toEqual([])
})

test('the first stage has nothing to its left, and a card dropped where it was is not saved', async () => {
  const { moves } = await openBoard()
  await pickUp(1)
  await press('ArrowLeft')
  await press('Space', ' ')
  expect(await screen.findByText('Deal 1 was dropped in New.')).toBeInTheDocument()
  expect(moves()).toEqual([])
})

test('the mouse drags a card into an empty column, which takes the usual probability', async () => {
  const { moves } = await openBoard()
  await drag(2, { x: middleOf('Proposal'), y: 300 })
  await waitFor(() => expect(moves()).toHaveLength(1))
  expect(moves()[0]).toMatchObject({ request: 'POST /deals/2/move', body: { stage: 'Proposal', before_id: null } })
  expect(names('Proposal')).toEqual(['Deal 2'])
  expect(column('Proposal').getByText('$500')).toBeVisible()
})

test('a card let go outside the board stays where it was', async () => {
  const { moves } = await openBoard()
  await drag(2, { x: 5000, y: 5000 })
  expect(names('New')).toEqual(['Deal 1', 'Deal 2', 'Deal 3'])
  expect(moves()).toEqual([])
})

test('a deal added in a column starts in that stage', async () => {
  await openBoard()
  await user.click(screen.getByRole('button', { name: 'Add a deal in Negotiation' }))
  expect(screen.getByRole('combobox', { name: /Stage/ })).toHaveTextContent('Negotiation')
  expect(screen.getByLabelText(/Probability/)).toHaveValue('75')
})

test('a board that fails to load can be tried again', async () => {
  let working = false
  fakeApi({
    'GET /pipeline': () => (working ? { body: makeBoard() } : { status: 400, body: { message: 'Not now' } }),
  })
  open('/pipeline')
  expect(screen.getByRole('status', { name: 'Loading' })).toBeVisible()
  expect(await screen.findByRole('alert')).toHaveTextContent('Not now')
  working = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('region', { name: 'New' })).toBeVisible()
})
