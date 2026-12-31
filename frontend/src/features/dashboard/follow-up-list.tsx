import { useState, type ReactNode } from 'react'
import { Button } from '@/components/button'
import { EmptyState } from '@/components/states'
import { changeActivity, type Entry } from '@/features/activities/api'
import { OverdueMark, RecordLink, TodayMark } from '@/features/activities/entry-parts'
import { formatCount, formatDay } from '@/lib/format'
import { useSave } from '@/lib/queries'
import type { FollowUps } from './api'

const SHOWN_AT_FIRST = 8

export function FollowUpList({ followUps: { overdue, today, next } }: { followUps: FollowUps }) {
  if (overdue.length + today.length + next.length === 0) {
    return <EmptyState>No follow-ups due this week. Add one when you log an activity on a contact or deal.</EmptyState>
  }
  return (
    <div className="flex flex-col gap-2.5">
      <Group label="Overdue" heading={<OverdueMark />} entries={overdue} empty="Nothing overdue." />
      <Group label="Today" heading={<TodayMark />} entries={today} empty="Nothing due today." />
      <Group
        label="Next 7 days"
        heading={<span className="text-label font-semibold">Next 7 days</span>}
        entries={next}
        empty="Nothing due in the next 7 days."
      />
    </div>
  )
}

function Group({
  label,
  heading,
  entries,
  empty,
}: {
  label: string
  heading: ReactNode
  entries: Entry[]
  empty: string
}) {
  const [all, setAll] = useState(false)
  const shown = all ? entries : entries.slice(0, SHOWN_AT_FIRST)
  return (
    <section aria-label={label}>
      <h3 className="flex items-center gap-2 rounded-control bg-page px-2.5 py-1.25">
        {heading}
        <span className="num text-label font-medium text-muted">{formatCount(entries.length)}</span>
      </h3>
      {entries.length === 0 && <p className="px-2.5 py-1 text-muted">{empty}</p>}
      <ul>
        {shown.map((entry) => (
          <FollowUp key={entry.id} entry={entry} />
        ))}
      </ul>
      {shown.length < entries.length && (
        <Button className="mt-1 h-8" onClick={() => setAll(true)}>
          Show {formatCount(entries.length - shown.length)} more
        </Button>
      )}
    </section>
  )
}

function FollowUp({ entry }: { entry: Entry }) {
  const marking = useSave({ save: () => changeActivity(entry.id, { done: true }), message: 'Marked done' })
  return (
    <li className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-x-2.5 rounded-control px-2.5 py-1.25 hover:bg-page">
      <input
        type="checkbox"
        aria-label={`Mark done: ${entry.description}`}
        className="row-span-2 size-4"
        checked={marking.isPending || marking.isSuccess}
        disabled={marking.isPending}
        onChange={() => marking.mutate(undefined)}
      />
      <span className="line-clamp-2 font-medium break-words">{entry.description}</span>
      <span className="num row-span-2 text-label font-medium text-muted">{formatDay(entry.follow_up_date!)}</span>
      <span className="truncate text-label">
        <RecordLink entry={entry} />
      </span>
    </li>
  )
}
