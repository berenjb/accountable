import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router'
import { IconButton } from '@/components/button'
import type { Deal } from '@/features/deals/api'
import { STAGE_LOOKS, type Stage } from '@/features/deals/stages'
import { formatMoney, plural } from '@/lib/format'
import type { Totals } from './board'
import { DealCard } from './deal-card'
import { columnId } from './drag'

type BoardColumnProps = { stage: Stage; deals: Deal[]; totals: Totals; onAdd: (stage: Stage) => void }

export function BoardColumn({ stage, deals, totals, onAdd }: BoardColumnProps) {
  const { fill, tint, on } = STAGE_LOOKS[stage]
  const { setNodeRef } = useDroppable({ id: columnId(stage) })

  return (
    <section
      ref={setNodeRef}
      aria-label={stage}
      className={`flex min-h-0 flex-col overflow-hidden rounded-panel ${tint}`}
    >
      <div className={`flex items-center justify-between py-1.25 pr-1.5 pl-3 ${fill} ${on}`}>
        <h2 className="text-column font-bold tracking-tight">{stage}</h2>
        <IconButton label={`Add a deal in ${stage}`} onClick={() => onAdd(stage)}>
          <Plus />
        </IconButton>
      </div>
      <ColumnTotals totals={totals} />
      <SortableContext items={deals.map((deal) => deal.id)} strategy={verticalListSortingStrategy}>
        <ul
          aria-label={`${stage} deals`}
          className="thin-scroll relative flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-1.5 pb-1.5"
        >
          {deals.map((deal) => (
            <SortableCard key={deal.id} deal={deal} />
          ))}
        </ul>
      </SortableContext>
    </section>
  )
}

function ColumnTotals({ totals }: { totals: Totals }) {
  return (
    <div className="px-3 pt-1.5 pb-1.75 text-label">
      <p className="flex justify-between gap-1">
        <span>{plural(totals.count, 'deal')}</span>
        <b className="num text-body font-semibold">{formatMoney(totals.value)}</b>
      </p>
      <p className="flex justify-between gap-1">
        <span>Expected</span>
        <span className="num">{formatMoney(totals.expected)}</span>
      </p>
    </div>
  )
}

function SortableCard({ deal }: { deal: Deal }) {
  const navigate = useNavigate()
  const { setNodeRef, setActivatorNodeRef, attributes, listeners, transform, transition, isDragging } = useSortable({
    id: deal.id,
  })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className="shrink-0">
      <div
        ref={setActivatorNodeRef}
        className="cursor-grab touch-manipulation rounded-control focus-visible:-outline-offset-2"
        {...attributes}
        role="button"
        tabIndex={0}
        {...listeners}
        aria-label={`${deal.name}, ${deal.stage}, ${formatMoney(deal.value)}${deal.late ? ', late' : ''}`}
        onClick={() => navigate(`/deals/${deal.id}`)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !isDragging) navigate(`/deals/${deal.id}`)
          else listeners?.onKeyDown?.(event)
        }}
      >
        {isDragging ? (
          <div className="rounded-control bg-cerulean/20">
            <div className="invisible">
              <DealCard deal={deal} />
            </div>
          </div>
        ) : (
          <DealCard deal={deal} />
        )}
      </div>
    </li>
  )
}
