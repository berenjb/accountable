import { useInfiniteQuery } from '@tanstack/react-query'
import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Button, IconButton } from '@/components/button'
import { DeleteDialog } from '@/components/delete-dialog'
import { EmptyState, ErrorState, PlaceholderLines } from '@/components/states'
import { formatDay, formatMoment } from '@/lib/format'
import { useSave } from '@/lib/queries'
import { ActivityForm } from './activity-form'
import {
  changeActivity,
  deleteActivity,
  getTimeline,
  isLogged,
  logActivity,
  type ActivityValues,
  type Entry,
  type TimelineOf,
} from './api'
import { DueMark, EntryTitle, KindIcon } from './entry-parts'

/** Everything that happened with a record, newest first. Contacts and deals have a box for logging more. */
export function Timeline({ of, id }: { of: TimelineOf; id: number }) {
  const { data, error, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useInfiniteQuery(getTimeline(of, id))
  const entries = data?.pages.flatMap((page) => page.items) ?? []

  return (
    <div className="flex flex-col gap-2">
      {of === 'contacts' && <LogBox on={{ contact_id: id }} />}
      {of === 'deals' && <LogBox on={{ deal_id: id }} />}
      {!data && !error && <PlaceholderLines count={6} />}
      {error && !data && <ErrorState error={error} onRetry={refetch} />}
      {data && entries.length === 0 && (
        <EmptyState>
          {of === 'organizations'
            ? 'Nothing yet. Log activities on its contacts and deals.'
            : 'Nothing yet. Log the first note, call or email above.'}
        </EmptyState>
      )}
      <ol aria-label="Timeline entries" className="-mx-2.5">
        {entries.map((entry) => (
          <TimelineEntry key={entry.id} entry={entry} />
        ))}
      </ol>
      {hasNextPage && (
        <Button className="self-start" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          Show older entries
        </Button>
      )}
    </div>
  )
}

function LogBox({ on }: { on: { contact_id: number } | { deal_id: number } }) {
  const logging = useSave({
    save: (values: ActivityValues) => logActivity(on, values),
    message: ({ kind }) => `${kind} was logged`,
    showsErrors: true,
  })
  return (
    <div className="mb-2">
      <ActivityForm saving={logging.isPending} onSave={logging.mutate} />
    </div>
  )
}

function TimelineEntry({ entry }: { entry: Entry }) {
  const [open, setOpen] = useState<'edit' | 'delete'>()
  const close = () => setOpen(undefined)
  const saving = useSave({
    save: (values: ActivityValues) => changeActivity(entry.id, values),
    message: ({ kind }) => `${kind} was saved`,
    onSaved: close,
    showsErrors: true,
  })
  const marking = useSave({
    save: (done: boolean) => changeActivity(entry.id, { done }),
    message: ({ done }) => (done ? 'Marked done' : 'Marked not done'),
  })
  const done = marking.isPending ? marking.variables : entry.done

  if (open === 'edit' && isLogged(entry)) {
    return (
      <li className="rounded-card bg-cerulean-tint/40 p-2.5 [&_input]:bg-panel [&_textarea]:bg-panel">
        <ActivityForm entry={entry} saving={saving.isPending} onSave={saving.mutate} onCancel={close} />
      </li>
    )
  }

  return (
    <li className="group flex gap-3 rounded-control px-2.5 py-2 hover:bg-page">
      <span className="pt-0.5">
        <KindIcon kind={entry.kind} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 font-medium">
            <EntryTitle entry={entry} />
          </p>
          <time dateTime={entry.occurred_at} className="num pt-0.5 text-label text-muted">
            {formatMoment(entry.occurred_at)}
          </time>
        </div>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <p className="break-words whitespace-pre-line text-muted">{entry.description}</p>
            {entry.follow_up_date && (
              <label className="mt-1 inline-flex cursor-pointer items-center gap-2 text-small">
                <input
                  type="checkbox"
                  className="size-4"
                  checked={done}
                  disabled={marking.isPending}
                  onChange={() => marking.mutate(!done)}
                />
                {done ? 'Followed up' : 'Follow up'}, due{' '}
                <span className="num text-label">{formatDay(entry.follow_up_date)}</span>
                {!done && <DueMark date={entry.follow_up_date} />}
              </label>
            )}
          </div>
          {isLogged(entry) && (
            <span className="-mt-0.5 -mb-1.5 flex opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
              <IconButton label="Edit activity" className="text-muted" onClick={() => setOpen('edit')}>
                <Pencil />
              </IconButton>
              <IconButton label="Delete activity" className="text-muted" onClick={() => setOpen('delete')}>
                <Trash2 />
              </IconButton>
            </span>
          )}
        </div>
      </div>
      {open === 'delete' && (
        <DeleteDialog
          name={`this ${entry.kind.toLowerCase()}`}
          queryKey={['activities', entry.id]}
          consequence={async () =>
            entry.follow_up_date ? 'Its follow-up goes with it.' : 'It is removed from every timeline it appears in.'
          }
          remove={() => deleteActivity(entry.id)}
          message={`${entry.kind} was deleted`}
          onClose={close}
        />
      )}
    </li>
  )
}
