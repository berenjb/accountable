import { Pencil, Trash2 } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from './button'
import { Page, Panel } from './page'
import { Placeholder, PlaceholderLines } from './states'

export type Detail = { label: string; value: ReactNode; wide?: boolean }

/** The fields at the top of a record's page. */
export function Details({ items }: { items: Detail[] }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
      {items.map(({ label, value, wide }) => (
        <div key={label} className={`min-w-0 ${wide ? 'col-span-2' : ''}`}>
          <dt className="text-label font-medium text-muted">{label}</dt>
          <dd className="break-words">{value || <span className="text-muted">None</span>}</dd>
        </div>
      ))}
    </dl>
  )
}

export function RecordActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <Button onClick={onEdit}>
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button onClick={onDelete}>
        <Trash2 aria-hidden />
        Delete
      </Button>
    </>
  )
}

/** The shape of a record's page while it loads. */
export function RecordLoading({ title }: { title: string }) {
  return (
    <Page title={title} actions={<Placeholder className="h-9 w-40 bg-panel" />}>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-3">
        <Panel title="Details">
          <PlaceholderLines count={4} />
        </Panel>
        <Panel title="Timeline">
          <PlaceholderLines count={6} />
        </Panel>
      </div>
    </Page>
  )
}
