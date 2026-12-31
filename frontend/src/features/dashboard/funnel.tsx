import { Tooltip } from 'radix-ui'
import { STAGE_LOOKS } from '@/features/deals/stages'
import { formatMoney, formatMoneyShort, plural } from '@/lib/format'
import type { FunnelStage } from './api'

/** Each bar is the value of the deals at that stage or a later one. */
export function Funnel({ stages }: { stages: FunnelStage[] }) {
  const widest = stages[0].value
  return (
    <Tooltip.Provider delayDuration={0}>
      <ul className="mt-5 grid grid-cols-[92px_minmax(0,1fr)_58px_minmax(78px,auto)] gap-y-1.75">
        {stages.map(({ stage, value, count }) => (
          <Tooltip.Root key={stage}>
            <Tooltip.Trigger asChild>
              <li className="col-span-4 grid grid-cols-subgrid items-center">
                <span className="font-medium">{stage}</span>
                <span
                  className={`h-7.5 rounded-r-[4px] ${STAGE_LOOKS[stage].fill}`}
                  style={{ width: `${widest ? (value / widest) * 100 : 0}%` }}
                />
                <span className="num text-right text-small">{formatMoneyShort(value)}</span>
                <span className="num pl-2 text-right text-small whitespace-nowrap text-muted">
                  {plural(count, 'deal')}
                </span>
              </li>
            </Tooltip.Trigger>
            <Tooltip.Portal>
              <Tooltip.Content
                sideOffset={-4}
                className="z-10 rounded-control bg-tooltip px-3 py-2 text-label text-tooltip-text shadow-float"
              >
                <b className="num block text-body font-semibold">{formatMoney(value)}</b>
                {plural(count, 'deal')} reached {stage}
              </Tooltip.Content>
            </Tooltip.Portal>
          </Tooltip.Root>
        ))}
      </ul>
    </Tooltip.Provider>
  )
}
