import { Link } from 'react-router'
import { EmptyState } from '@/components/states'
import { formatDay, formatMoney } from '@/lib/format'
import type { RelatedDeal } from './api'
import { LateMark, StageChip } from './marks'

/** The deals listed on the page of an organization or contact. */
export function RelatedDeals({ deals, empty }: { deals: RelatedDeal[]; empty: string }) {
  if (deals.length === 0) return <EmptyState>{empty}</EmptyState>
  return (
    <ul className="-mx-2.5">
      {deals.map((deal) => (
        <li
          key={deal.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-control px-2.5 py-1.5 hover:bg-page"
        >
          <Link className="truncate font-medium hover:underline" to={`/deals/${deal.id}`}>
            {deal.name}
          </Link>
          <span className="num text-right text-small font-semibold">{formatMoney(deal.value)}</span>
          <span className="mt-0.5 flex gap-1.5">
            <StageChip stage={deal.stage} />
            {deal.late && <LateMark />}
          </span>
          <span className="num text-right text-label text-muted">{formatDay(deal.close_date)}</span>
        </li>
      ))}
    </ul>
  )
}
