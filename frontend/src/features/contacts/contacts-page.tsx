import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/button'
import { DataTable, type Column } from '@/components/data-table'
import { Page } from '@/components/page'
import { EmptyState } from '@/components/states'
import { formatCount } from '@/lib/format'
import { useTableState } from '@/lib/table-state'
import { CONTACT_STATUSES, listContacts, toStatus, type ContactPageData, type ContactRow } from './api'
import { ContactForm } from './contact-form'
import { DeleteContact } from './delete-contact'
import { StatusChip } from './status-chip'

const path = (row: { id: number }) => `/contacts/${row.id}`

const columns: Column<ContactRow>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: (row) => (
      <Link className="font-medium hover:underline" to={path(row)}>
        {row.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    cell: (row) =>
      row.organization_id && (
        <Link className="link" to={`/organizations/${row.organization_id}`}>
          {row.organization_name}
        </Link>
      ),
  },
  { id: 'job_title', header: 'Job title', cell: (row) => row.job_title },
  {
    id: 'email',
    header: 'Email',
    width: '24%',
    cell: (row) =>
      row.email && (
        <a className="link" href={`mailto:${row.email}`}>
          {row.email}
        </a>
      ),
  },
  { id: 'phone', header: 'Phone', width: '13%', cell: (row) => <span className="num text-small">{row.phone}</span> },
  { id: 'status', header: 'Status', width: '10%', cell: (row) => <StatusChip status={row.status} /> },
]

export function ContactsPage() {
  const table = useTableState(columns)
  const query = useQuery(listContacts(table.state))
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ContactRow>()
  const [deleting, setDeleting] = useState<ContactRow>()
  const status = toStatus(table.state.filter)

  return (
    <Page
      fixed
      title="Contacts"
      actions={
        <Button look="primary" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          Add contact
        </Button>
      }
    >
      <DataTable
        noun="contacts"
        columns={columns}
        query={query}
        table={table}
        path={path}
        onEdit={setEditing}
        onDelete={setDeleting}
        filter={
          <StatusFilter
            selected={status ?? 'All'}
            counts={query.data?.status_counts}
            onSelect={(choice) => table.change({ filter: choice === 'All' ? '' : choice.toLowerCase() })}
          />
        }
        empty={
          <EmptyState action={<Button onClick={() => setAdding(true)}>Add contact</Button>}>
            No contacts yet. Add the first person you deal with.
          </EmptyState>
        }
      />
      {adding && <ContactForm start={{ status }} onClose={() => setAdding(false)} />}
      {editing && <ContactForm contact={editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteContact contact={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  )
}

type Choice = keyof ContactPageData['status_counts']

function StatusFilter({
  selected,
  counts,
  onSelect,
}: {
  selected: Choice
  counts?: ContactPageData['status_counts']
  onSelect: (choice: Choice) => void
}) {
  return (
    <div role="group" aria-label="Filter by status" className="flex gap-1">
      {(['All', ...CONTACT_STATUSES] as const).map((choice) => (
        <button
          key={choice}
          type="button"
          aria-pressed={choice === selected}
          onClick={() => onSelect(choice)}
          className={`flex h-9 items-center gap-2 rounded-control px-3 ${choice === selected ? 'bg-cerulean-tint font-semibold' : 'text-muted hover:bg-page'}`}
        >
          {choice}
          <span className="num min-w-6 text-label">{counts && formatCount(counts[choice])}</span>
        </button>
      ))}
    </div>
  )
}
