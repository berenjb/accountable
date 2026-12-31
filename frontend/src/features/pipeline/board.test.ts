import { expect, test } from 'vitest'
import { STAGES, type Stage } from '@/features/deals/stages'
import { makeDeal } from '@/test-utils'
import { applyMove, totalsOf, type Board } from './board'

const TODAY = '2026-03-12'

function makeBoard(cards: Partial<Record<Stage, ReturnType<typeof makeDeal>[]>>): Board {
  const columns = STAGES.map((stage) => ({ stage, cards: cards[stage] ?? [], ...totalsOf(cards[stage] ?? []) }))
  return { columns, open: totalsOf(columns.slice(0, 4).flatMap((column) => column.cards)) }
}

const board = makeBoard({
  New: [makeDeal(1), makeDeal(2, 'New', { value: 500, probability: 50 }), makeDeal(3)],
  Proposal: [makeDeal(4, 'Proposal', { value: 2000, probability: 50 }), makeDeal(5, 'Proposal', { probability: 50 })],
})
const column = (from: Board, stage: Stage) => from.columns.find((held) => held.stage === stage)!
const ids = (from: Board, stage: Stage) => column(from, stage).cards.map((card) => card.id)

test('moves within a column change only the order', () => {
  expect(ids(applyMove(board, { id: 3, stage: 'New', before_id: 1 }, TODAY), 'New')).toEqual([3, 1, 2])
  const moved = applyMove(board, { id: 1, stage: 'New', before_id: null }, TODAY)
  expect(ids(moved, 'New')).toEqual([2, 3, 1])
  expect(moved.open).toEqual(board.open)
  expect(column(moved, 'New').cards[0].probability).toBe(50)
})

test('moves to another column follow the stage rules and change the totals', () => {
  const moved = applyMove(board, { id: 2, stage: 'Proposal', before_id: 5 }, TODAY)
  expect(ids(moved, 'New')).toEqual([1, 3])
  expect(ids(moved, 'Proposal')).toEqual([4, 2, 5])
  expect(column(moved, 'New')).toMatchObject({ count: 2, value: 2000, expected: 200 })
  expect(column(moved, 'Proposal')).toMatchObject({ count: 3, value: 3500, expected: 1750 })
  const won = applyMove(board, { id: 4, stage: 'Won', before_id: null }, TODAY)
  expect(column(won, 'Won').cards[0]).toMatchObject({ stage: 'Won', probability: 100, close_date: TODAY, late: false })
  expect(won.open).toEqual({ count: 4, value: 3500, expected: 950 })
})

test('a late card stops being late when it closes, and is late again if an old one is reopened', () => {
  const old = makeBoard({
    New: [makeDeal(1, 'New', { close_date: '2026-03-01', late: true })],
    Lost: [makeDeal(2, 'Lost', { close_date: '2026-03-01' })],
  })
  expect(column(applyMove(old, { id: 1, stage: 'Lost', before_id: 2 }, TODAY), 'Lost').cards[0].late).toBe(false)
  expect(column(applyMove(old, { id: 2, stage: 'New', before_id: 1 }, TODAY), 'New').cards[0].late).toBe(true)
})

test('applying a move twice is the same as once', () => {
  const move = { id: 2, stage: 'Proposal', before_id: 5 } as const
  const once = applyMove(board, move, TODAY)
  expect(applyMove(once, move, TODAY)).toEqual(once)
})

test('a deal that has gone is left out', () => {
  expect(applyMove(board, { id: 99, stage: 'New', before_id: null }, TODAY)).toBe(board)
})
