import { memo } from 'react'
import type { Deal } from '@/features/deals/api'
import { LateMark } from '@/features/deals/marks'
import { formatDay, formatMoney } from '@/lib/format'

export const DealCard = memo(function DealCard({ deal, floating }: { deal: Deal; floating?: boolean }) {
  return (
    <div
      className={`rounded-control bg-panel px-2 py-1.5 text-label ${floating ? 'cursor-grabbing shadow-float' : 'hover:bg-hover'}`}
    >
      <h3 className="text-small leading-[1.35] font-semibold">{deal.name}</h3>
      <p className="truncate text-muted">{deal.organization_name}</p>
      <div className="flex items-center justify-between gap-1.5">
        <span className="num text-small font-semibold">{formatMoney(deal.value)}</span>
        {deal.late && <LateMark small />}
      </div>
      <p className="truncate">{deal.main_contact_name ?? <span className="text-muted">No main contact</span>}</p>
      <p className="num text-muted">{formatDay(deal.close_date)}</p>
    </div>
  )
})
