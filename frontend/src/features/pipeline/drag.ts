import {
  closestCenter,
  closestCorners,
  KeyboardCode,
  pointerWithin,
  type CollisionDetection,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { STAGES, type Stage } from '@/features/deals/stages'

/** The ids of the cards in each column */
export type Lists = Record<Stage, number[]>

export const columnId = (stage: Stage) => `column:${stage}`

const stageOfColumn = (id: unknown) => STAGES.find((stage) => columnId(stage) === id)

export const stageOf = (lists: Lists, id: unknown): Stage | undefined =>
  stageOfColumn(id) ?? STAGES.find((stage) => lists[stage].includes(Number(id)))

/** With the mouse: the column under the pointer, then the nearest card in it. */
export const findTarget =
  (lists: Lists): CollisionDetection =>
  (args) => {
    if (!args.pointerCoordinates) {
      return closestCorners({
        ...args,
        // A column itself is only a target when it has no cards
        droppableContainers: args.droppableContainers.filter(({ id }) => {
          const stage = stageOfColumn(id)
          return !stage || lists[stage].length === 0
        }),
      })
    }
    const columns = args.droppableContainers.filter(({ id }) => stageOfColumn(id))
    const [column] = pointerWithin({ ...args, droppableContainers: columns })
    const stage = column && stageOfColumn(column.id)
    if (!stage) return []
    const cards = args.droppableContainers.filter(({ id }) => lists[stage].includes(Number(id)))
    return cards.length ? closestCenter({ ...args, droppableContainers: cards }) : [column]
  }

/** With the keyboard: up and down go through the column, left and right go to the next one. */
export const moveByKey =
  (lists: Lists): KeyboardCoordinateGetter =>
  (event, { context }) => {
    const { active, collisionRect, droppableRects } = context
    const stage = active && stageOf(lists, active.id)
    if (!stage || !collisionRect) return
    const { top } = collisionRect
    const rectsIn = (column: Stage) => lists[column].flatMap((id) => droppableRects.get(id) ?? [])

    let target: { left: number; top: number } | undefined
    if (event.code === KeyboardCode.Down) {
      target = rectsIn(stage)
        .filter((rect) => rect.top > top + 1)
        .sort((a, b) => a.top - b.top)[0]
    } else if (event.code === KeyboardCode.Up) {
      target = rectsIn(stage)
        .filter((rect) => rect.top < top - 1)
        .sort((a, b) => b.top - a.top)[0]
    } else if (event.code === KeyboardCode.Left || event.code === KeyboardCode.Right) {
      const next = STAGES[STAGES.indexOf(stage) + (event.code === KeyboardCode.Right ? 1 : -1)]
      if (!next) return
      target =
        rectsIn(next).sort((a, b) => Math.abs(a.top - top) - Math.abs(b.top - top))[0] ??
        droppableRects.get(columnId(next))
    }
    if (!target) return
    event.preventDefault()
    return { x: target.left, y: target.top }
  }

/** Moves the card into the column it is over, if it isn't there already. */
export function moveToColumn(lists: Lists, { active, over }: Pick<DragEndEvent, 'active' | 'over'>): Lists {
  const id = Number(active.id)
  const from = stageOf(lists, id)
  const to = over && stageOf(lists, over.id)
  if (!from || !to || from === to) return lists
  const target = [...lists[to]]
  const overAt = target.indexOf(Number(over.id))
  const rect = active.rect.current.translated
  const below = rect && rect.top > over.rect.top + over.rect.height / 2
  target.splice(overAt === -1 ? target.length : overAt + (below ? 1 : 0), 0, id)
  return { ...lists, [from]: lists[from].filter((other) => other !== id), [to]: target }
}
