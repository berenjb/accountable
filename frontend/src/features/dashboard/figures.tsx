import type { ReactNode } from 'react'
import { OverdueMark, TodayMark } from '@/features/activities/entry-parts'
import { formatCount, formatMoney, formatMoneyShort, parseDay, plural } from '@/lib/format'
import type { Dashboard, Month } from './api'

const monthName = (month: Month) => parseDay(month.month).toLocaleDateString('en-US', { month: 'long' })

export function changeFrom(before: Month, now: Month): string {
  const change = now.value - before.value
  if (change === 0) return `Same as ${monthName(before)}`
  return `${formatMoneyShort(Math.abs(change))} ${change > 0 ? 'more' : 'less'} than ${monthName(before)}`
}

function Figure({
  label,
  figure,
  exact,
  children,
}: {
  label: string
  figure: string
  exact?: string
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={label} className="flex min-w-0 flex-col">
      <h2 className="text-label font-medium text-muted">{label}</h2>
      <div className="flex min-h-9.5 items-center gap-3">
        <strong title={exact} className="num text-figure font-semibold tracking-tighter">
          {figure}
        </strong>
        <div className="flex flex-col justify-center text-label leading-[1.35] text-muted">{children}</div>
      </div>
    </div>
  )
}

export function Figures({ data: { months, open, follow_ups } }: { data: Dashboard }) {
  const now = months[months.length - 1]
  const { overdue, today } = follow_ups
  return (
    <section
      aria-label="Main figures"
      className="grid grid-cols-[1.35fr_1fr_1.2fr_1fr] gap-6 rounded-panel bg-panel px-4.5 py-3"
    >
      <Figure label="Won this month" figure={formatMoneyShort(now.value)} exact={formatMoney(now.value)}>
        <span>{plural(now.count, 'deal')}</span>
        <span>{changeFrom(months[months.length - 2], now)}</span>
      </Figure>
      <Figure label="Open pipeline" figure={formatMoneyShort(open.value)} exact={formatMoney(open.value)}>
        {plural(open.count, 'open deal')}
      </Figure>
      <Figure label="Expected revenue" figure={formatMoneyShort(open.expected)} exact={formatMoney(open.expected)}>
        <span>Value times</span>
        <span>chance of closing</span>
      </Figure>
      <Figure label="Follow-ups" figure={formatCount(overdue.length + today.length)}>
        <OverdueMark count={overdue.length} />
        <TodayMark count={today.length} />
      </Figure>
    </section>
  )
}
