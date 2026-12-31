import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import { Plus } from 'lucide-react'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@/components/button'
import { Page, Panel } from '@/components/page'
import { ErrorState, Placeholder } from '@/components/states'
import type { Deal } from '@/features/deals/api'
import { DealForm } from '@/features/deals/deal-form'
import { STAGE_LOOKS, STAGES, type Stage } from '@/features/deals/stages'
import { formatCount, formatMoney } from '@/lib/format'
import type { Board, Move, Totals } from './board'
import { BoardColumn } from './board-column'
import { DealCard } from './deal-card'
import { findTarget, moveByKey, moveToColumn, stageOf, type Lists } from './drag'
import { useBoard } from './use-board'

const COLUMNS = 'grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(165px,1fr))] gap-2 overflow-x-auto'

export function PipelinePage() {
  const { board, move, error, refetch } = useBoard()
  const [adding, setAdding] = useState<Stage>()

  return (
    <Page
      fixed
      title="Pipeline"
      beside={board && <OpenTotals totals={board.open} />}
      actions={
        <Button look="primary" onClick={() => setAdding('New')}>
          <Plus aria-hidden />
          Add deal
        </Button>
      }
    >
      {board ? (
        <Columns board={board} move={move} onAdd={setAdding} />
      ) : error ? (
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      ) : (
        <LoadingColumns />
      )}
      {adding && <DealForm start={{ stage: adding }} onClose={() => setAdding(undefined)} />}
    </Page>
  )
}

function OpenTotals({ totals }: { totals: Totals }) {
  const figures = [
    ['Open deals', formatCount(totals.count)],
    ['Total value', formatMoney(totals.value)],
    ['Expected revenue', formatMoney(totals.expected)],
  ]
  return (
    <dl aria-label="Open deals" className="ml-3 flex gap-7">
      {figures.map(([label, figure]) => (
        <div key={label} className="flex items-baseline gap-1.5 whitespace-nowrap">
          <dt className="text-muted">{label}</dt>
          <dd className="num text-total font-semibold">{figure}</dd>
        </div>
      ))}
    </dl>
  )
}

function Columns({ board, move, onAdd }: { board: Board; move: (move: Move) => void; onAdd: (stage: Stage) => void }) {
  const deals = useMemo(
    () => new Map(board.columns.flatMap((column) => column.cards).map((deal): [number, Deal] => [deal.id, deal])),
    [board],
  )
  // While a card is being dragged, the columns follow it. The totals wait until it is dropped.
  const [dragging, setDragging] = useState<{ id: number; lists: Lists }>()
  const lists =
    dragging?.lists ??
    (Object.fromEntries(board.columns.map(({ stage, cards }) => [stage, cards.map(({ id }) => id)])) as Lists)

  // dnd-kit keeps the keyboard's options from the start of a drag, so they read the latest lists from here
  const latest = useRef(lists)
  useLayoutEffect(() => {
    latest.current = lists
  })
  const sensors = useSensors(
    // Moving a little starts a drag, so that a plain click can open the deal
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: (event, args) => moveByKey(latest.current)(event, args),
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter', 'Tab'] },
    }),
  )

  function follow(event: Pick<DragEndEvent, 'active' | 'over'>) {
    const next = moveToColumn(lists, event)
    if (next !== lists) setDragging({ id: Number(event.active.id), lists: next })
  }

  function drop({ active, over }: DragEndEvent) {
    setDragging(undefined)
    const id = Number(active.id)
    const stage = stageOf(lists, id)
    const before = deals.get(id)
    if (!over || !stage || !before) return
    const column = lists[stage]
    const to = column.indexOf(Number(over.id))
    const order = to === -1 ? column : arrayMove(column, column.indexOf(id), to)
    const nextTo = (ids: number[]) => ids[ids.indexOf(id) + 1] ?? null
    const wasIn = board.columns.find((held) => held.stage === before.stage)!.cards.map((card) => card.id)
    if (stage === before.stage && nextTo(order) === nextTo(wasIn)) return
    move({ id, stage, before_id: nextTo(order) })
  }

  const name = (id: unknown) => deals.get(Number(id))?.name ?? 'The deal'
  const announcements: Announcements = {
    onDragStart: ({ active }) => `Picked up ${name(active.id)}.`,
    onDragOver: ({ active, over }) => {
      const stage = over && stageOf(lists, over.id)
      return stage ? `${name(active.id)} is over ${stage}.` : undefined
    },
    onDragEnd: ({ active }) => `${name(active.id)} was dropped in ${stageOf(lists, active.id)}.`,
    onDragCancel: ({ active }) => `${name(active.id)} was put back.`,
  }
  const held = dragging && deals.get(dragging.id)

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={findTarget(lists)}
      accessibility={{
        announcements,
        screenReaderInstructions: {
          draggable:
            'Press Enter to open the deal. Press Space to pick it up, the arrow keys to move it, Space to drop it and Escape to put it back.',
        },
      }}
      onDragStart={({ active }) => setDragging({ id: Number(active.id), lists })}
      onDragOver={follow}
      onDragEnd={drop}
      onDragCancel={() => setDragging(undefined)}
    >
      <div className={COLUMNS}>
        {board.columns.map((column) => (
          <BoardColumn
            key={column.stage}
            stage={column.stage}
            deals={lists[column.stage].flatMap((id) => deals.get(id) ?? [])}
            totals={column}
            onAdd={onAdd}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={null}>{held && <DealCard deal={held} floating />}</DragOverlay>
    </DndContext>
  )
}

function LoadingColumns() {
  return (
    <div role="status" aria-label="Loading" className={COLUMNS}>
      {STAGES.map((stage) => (
        <div key={stage} className={`flex flex-col gap-1 overflow-hidden rounded-panel ${STAGE_LOOKS[stage].tint}`}>
          <div
            className={`px-3 py-1.25 text-column leading-7 font-bold tracking-tight ${STAGE_LOOKS[stage].fill} ${STAGE_LOOKS[stage].on}`}
          >
            {stage}
          </div>
          <div className="mt-11.75 flex flex-col gap-1 px-1.5">
            {Array.from({ length: 4 }, (_, index) => (
              <Placeholder key={index} className="h-25 bg-panel/70" />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
