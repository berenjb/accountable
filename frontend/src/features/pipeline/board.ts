import type { Deal } from '@/features/deals/api'
import { isOpen, USUAL_PROBABILITY, type Stage } from '@/features/deals/stages'

export type Totals = { count: number; value: number; expected: number }
export type BoardColumn = Totals & { stage: Stage; cards: Deal[] }
export type Board = { open: Totals; columns: BoardColumn[] }

/** Put a deal in a stage, just above another deal, or at the bottom if there isn't one. */
export type Move = { id: number; stage: Stage; before_id: number | null }

export function totalsOf(cards: Deal[]): Totals {
  return {
    count: cards.length,
    value: cards.reduce((sum, card) => sum + card.value, 0),
    expected: cards.reduce((sum, card) => sum + card.value * card.probability, 0) / 100,
  }
}

/** The board as it will be once the move is saved. The backend applies the same rules. */
export function applyMove(board: Board, { id, stage, before_id }: Move, today: string): Board {
  const card = board.columns.flatMap((column) => column.cards).find((held) => held.id === id)
  if (!card) return board

  const moved = card.stage === stage ? card : { ...card, stage, probability: USUAL_PROBABILITY[stage] }
  if (moved !== card) {
    if (!isOpen(stage)) moved.close_date = today
    moved.late = isOpen(stage) && moved.close_date < today
  }

  const columns = board.columns.map((column) => {
    if (column.stage !== stage && column.stage !== card.stage) return column
    const cards = column.cards.filter((held) => held.id !== id)
    if (column.stage === stage) {
      const place = cards.findIndex((held) => held.id === before_id)
      cards.splice(place === -1 ? cards.length : place, 0, moved)
    }
    return { ...column, cards, ...totalsOf(cards) }
  })
  return { columns, open: totalsOf(columns.filter((column) => isOpen(column.stage)).flatMap((column) => column.cards)) }
}
