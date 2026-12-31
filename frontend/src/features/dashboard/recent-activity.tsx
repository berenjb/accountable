import { EmptyState } from '@/components/states'
import type { Entry } from '@/features/activities/api'
import { EntryTitle, KindIcon } from '@/features/activities/entry-parts'
import { formatAgo, formatMoment } from '@/lib/format'

/** The most entries the API sends */
const FULL = 10

export function RecentActivity({ entries }: { entries: Entry[] }) {
  if (entries.length === 0) return <EmptyState>Nothing yet. Activities appear here as you log them.</EmptyState>
  return (
    // A full list spreads out to fill the panel
    <ul className={`flex flex-1 flex-col gap-2.25 ${entries.length === FULL ? 'justify-between' : ''}`}>
      {entries.map((entry) => (
        <li key={entry.id} className="grid grid-cols-[18px_minmax(0,1fr)_auto] gap-x-2.5 text-small leading-[1.4]">
          <span className="pt-px">
            <KindIcon kind={entry.kind} />
          </span>
          <div className="min-w-0">
            <p className="break-words">
              <EntryTitle entry={entry} />
            </p>
            <p className="line-clamp-2 text-note break-words text-muted">{entry.description}</p>
          </div>
          <time
            dateTime={entry.occurred_at}
            title={formatMoment(entry.occurred_at)}
            className="text-note font-medium text-muted"
          >
            {formatAgo(entry.occurred_at)}
          </time>
        </li>
      ))}
    </ul>
  )
}
