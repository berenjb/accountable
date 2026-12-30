import { act, screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { STAGES, type Stage } from '@/features/deals/stages'
import { isoDayFromToday } from '@/lib/format'
import { fakeApi, makeDeal, show } from '@/test-utils'
import { applyMove, totalsOf, type Board, type Move } from './board'
import { useBoard } from './use-board'

const start: Board = (() => {
  const columns = STAGES.map((stage) => {
    const cards = stage === 'New' ? [makeDeal(1), makeDeal(2)] : []
    return { stage, cards, ...totalsOf(cards) }
  })
  return { columns, open: totalsOf(columns[0].cards) }
})()

let move: (move: Move) => void

function Probe() {
  const board = useBoard()
  move = board.move
  const inStage = (stage: Stage) => board.board?.columns.find((column) => column.stage === stage)!.cards.map((card) => card.id).join()
  return <p>{board.board && `New ${inStage('New')} Won ${inStage('Won')} open ${board.board.open.value}`}</p>
}

/** A reply that waits until it is told what to say. */
function held() {
  let reply!: (answer: { status?: number; body: unknown }) => void
  return { answer: new Promise<{ status?: number; body: unknown }>((resolve) => (reply = resolve)), reply: (answer: Parameters<typeof reply>[0]) => reply(answer) }
}

test('a move shows at once, and moves are sent one at a time', async () => {
  let saved = start
  const first = held()
  const sent = fakeApi({
    'GET /pipeline': () => ({ body: saved }),
    'POST /deals/1/move': () => first.answer,
    'POST /deals/2/move': () => ({ body: (saved = applyMove(saved, { id: 2, stage: 'Won', before_id: 1 }, isoDayFromToday())) }),
  })
  show(<Probe />)
  await screen.findByText('New 1,2 Won open 2000')
  act(() => move({ id: 1, stage: 'Won', before_id: null }))
  expect(screen.getByText('New 2 Won 1 open 1000')).toBeInTheDocument()
  act(() => move({ id: 2, stage: 'Won', before_id: 1 }))
  expect(screen.getByText('New Won 2,1 open 0')).toBeInTheDocument()
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent[1]).toMatchObject({ request: 'POST /deals/1/move', body: { stage: 'Won', before_id: null } })
  saved = applyMove(saved, { id: 1, stage: 'Won', before_id: null }, isoDayFromToday())
  first.reply({ body: saved })
  await waitFor(() => expect(sent.map(({ request }) => request)).toContain('POST /deals/2/move'))
  expect(screen.getByText('New Won 2,1 open 0')).toBeInTheDocument()
})

test('when a save fails, the card and the totals go back and a message says why', async () => {
  const answer = held()
  fakeApi({ 'GET /pipeline': () => ({ body: start }), 'POST /deals/1/move': () => answer.answer })
  show(<Probe />)
  await screen.findByText('New 1,2 Won open 2000')
  act(() => move({ id: 1, stage: 'Won', before_id: null }))
  expect(screen.getByText('New 2 Won 1 open 1000')).toBeInTheDocument()
  answer.reply({ status: 422, body: { message: 'The board has changed.' } })
  expect(await screen.findByText('New 1,2 Won open 2000')).toBeInTheDocument()
  expect(await screen.findByText("The deal wasn't moved. The board has changed.")).toBeInTheDocument()
})

test('a refresh that arrives late does not undo a newer move', async () => {
  const late = held()
  let refreshes = 0
  const saved = applyMove(start, { id: 2, stage: 'Won', before_id: null }, isoDayFromToday())
  fakeApi({
    'GET /pipeline': () => (refreshes++ === 0 ? { body: start } : late.answer),
    'POST /deals/1/move': () => ({ status: 422, body: { message: 'The board has changed.' } }),
    'POST /deals/2/move': () => ({ body: saved }),
  })
  show(<Probe />)
  await screen.findByText('New 1,2 Won open 2000')
  act(() => {
    move({ id: 1, stage: 'Won', before_id: null })
    move({ id: 2, stage: 'Won', before_id: null })
  })
  expect(await screen.findByText('New 1 Won 2 open 1000')).toBeInTheDocument()
  expect(refreshes).toBe(2)
  // The refresh after the failed move was answered before the second move was saved
  await act(async () => {
    late.reply({ body: start })
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
  expect(screen.getByText('New 1 Won 2 open 1000')).toBeInTheDocument()
})
