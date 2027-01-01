import type { ReactNode } from 'react'
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  useChartWidth,
  XAxis,
  YAxis,
} from 'recharts'
import { formatMoney, formatMoneyShort, parseDay, plural } from '@/lib/format'
import type { Month } from './api'

const LAST = 11
const AXIS_WIDTH = 46
const TICK = { fill: 'var(--color-muted)', fontSize: 12 }
const NUMBER_TICK = { ...TICK, fontFamily: 'var(--font-mono)' }

const monthName = (month: string, length: 'short' | 'long' = 'short') =>
  parseDay(month).toLocaleDateString('en-US', { month: length })

/** "June 2026", or "December 2026 so far" for the current month */
const fullMonth = (months: Month[], month: string) =>
  `${monthName(month, 'long')} ${month.slice(0, 4)}${month === months[LAST].month ? ' so far' : ''}`

function ChartTooltip({ main, detail }: { main: string; detail: string }) {
  return (
    <div className="rounded-control bg-tooltip px-3 py-2 text-label text-tooltip-text shadow-float">
      <b className="num block text-body font-semibold">{main}</b>
      {detail}
    </div>
  )
}

/** Round steps for the axis, such as 0, 100K and 200K. The largest size that fits at least twice below the top. */
export function axisSteps(top: number): number[] {
  if (top <= 0) return [0, 1, 2]
  const unit = 10 ** Math.floor(Math.log10(top))
  const sizes = [2, 1, 0.5, 0.2, 0.1].map((times) => times * unit)
  const step = sizes.find((size) => size * 2 <= top && Number.isInteger(size)) ?? 1
  return Array.from({ length: Math.floor(top / step) + 1 }, (_, index) => index * step)
}

/** Shared by both charts, so that their months line up one above the other. */
function MonthChart({
  months,
  height,
  label,
  figure,
  showMonths,
  formatStep,
  top,
  bottom,
  highest,
  children,
}: {
  months: Month[]
  height: number
  label: string
  figure: (month: Month) => string
  showMonths?: boolean
  formatStep: (value: number) => string
  /** Room above the chart */
  top: number
  /** Room below the chart */
  bottom: number
  /** The value at the top of the chart */
  highest: number
  children: ReactNode
}) {
  const steps = axisSteps(highest)
  const data = months.map((month, index) => ({
    ...month,
    // Two lines share the point before last: solid for full months, dashed for this one
    full: index < LAST ? month.value : null,
    partial: index >= LAST - 1 ? month.value : null,
  }))
  const description = months.map((month) => `${fullMonth(months, month.month)}: ${figure(month)}`).join(', ')
  return (
    <div role="img" aria-label={`${label}. ${description}`} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ top, right: 0, bottom, left: 0 }}
          barCategoryGap={1}
          accessibilityLayer={false}
        >
          <CartesianGrid vertical={false} syncWithTicks stroke="var(--color-line)" />
          <XAxis
            dataKey="month"
            scale="band"
            hide={!showMonths}
            interval={0}
            height={24}
            axisLine={false}
            tickLine={false}
            tick={({ x, y, payload, index }) => (
              <text
                x={x}
                y={Number(y) + 12}
                textAnchor="middle"
                fontSize={12}
                fill={`var(--color-${index === LAST ? 'ink' : 'muted'})`}
                fontWeight={index === LAST ? 600 : 400}
              >
                {monthName(payload.value)}
              </text>
            )}
          />
          <YAxis
            width={AXIS_WIDTH}
            axisLine={false}
            tickLine={false}
            tick={NUMBER_TICK}
            tickFormatter={formatStep}
            ticks={steps}
            interval={0}
            domain={[0, Math.max(highest, steps[steps.length - 1])]}
          />
          <Tooltip
            isAnimationActive={false}
            cursor={{ stroke: 'var(--color-grey)', fill: 'transparent' }}
            wrapperStyle={{ zIndex: 10 }}
            content={({ active, payload }) => {
              const month = payload?.[0]?.payload as Month | undefined
              return active && month ? (
                <ChartTooltip main={figure(month)} detail={fullMonth(months, month.month)} />
              ) : null
            }}
          />
          {children}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}

/** The label on this month's point, against the right edge of the chart */
function SoFar({ value, y }: { value: number; y: number }) {
  return (
    <text x={useChartWidth()} y={y} textAnchor="end" fontSize={12} fontWeight={600} fill="var(--color-ink)">
      <tspan fontFamily="var(--font-mono)">{formatMoneyShort(value)}</tspan> so far
    </text>
  )
}

export function RevenueChart({ months }: { months: Month[] }) {
  const max = Math.max(...months.map((month) => month.value))
  const line = { stroke: 'var(--color-green-text)', strokeWidth: 2, isAnimationActive: false, dot: false } as const
  const activeDot = { r: 5, fill: 'var(--color-green-text)', stroke: 'var(--color-panel)', strokeWidth: 2 }
  // The label goes under the line when the line comes down to this month from above
  const below = months[LAST].value < months[LAST - 1].value
  const nearBottom = months[LAST].value <= max * 0.2
  return (
    <MonthChart
      months={months}
      highest={max * 1.05}
      top={26}
      bottom={below && nearBottom ? 28 : 6}
      height={214}
      label="Revenue won each month"
      formatStep={formatMoneyShort}
      figure={(month) => `${formatMoney(month.value)} won`}
    >
      <Area
        dataKey="value"
        type="linear"
        stroke="none"
        fill="var(--color-green)"
        fillOpacity={0.1}
        isAnimationActive={false}
        activeDot={false}
      />
      <Line dataKey="full" type="linear" activeDot={activeDot} {...line} />
      <Line
        dataKey="partial"
        type="linear"
        {...line}
        strokeDasharray="4 4"
        activeDot={activeDot}
        dot={({ cx, cy, index }) =>
          index === LAST ? (
            <g key={index}>
              <circle
                cx={cx}
                cy={cy}
                r={5}
                fill="var(--color-panel)"
                stroke="var(--color-green-text)"
                strokeWidth={2}
              />
              <SoFar value={months[LAST].value} y={Number(cy) + (below ? 24 : -12)} />
            </g>
          ) : (
            <g key={index} />
          )
        }
      />
    </MonthChart>
  )
}

export function DealsChart({ months }: { months: Month[] }) {
  return (
    <MonthChart
      showMonths
      months={months}
      top={10}
      bottom={0}
      highest={Math.max(...months.map((month) => month.count))}
      height={120}
      label="Deals won each month"
      formatStep={String}
      figure={(month) => `${plural(month.count, 'deal')} won`}
    >
      <Bar dataKey="count" fill="var(--color-green)" radius={[4, 4, 0, 0]} isAnimationActive={false} />
    </MonthChart>
  )
}
