import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/button'
import { DataTable, type Column } from '@/components/data-table'
import { Page } from '@/components/page'
import { EmptyState } from '@/components/states'
import { formatDay, formatMoney } from '@/lib/format'
import { useTableState } from '@/lib/table-state'
import { listDeals, type Deal } from './api'
import { DealForm } from './deal-form'
import { DeleteDeal } from './delete-deal'
import { LateMark, StageChip } from './marks'

const path = (row: { id: number }) => `/deals/${row.id}`

const columns: Column<Deal>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '21%',
    cell: (row) => (
      <Link className="font-medium hover:underline" to={path(row)}>
        {row.name}
      </Link>
    ),
  },
  {
    id: 'organization',
    header: 'Organization',
    cell: (row) => (
      <Link className="link" to={`/organizations/${row.organization_id}`}>
        {row.organization_name}
      </Link>
    ),
  },
  {
    id: 'main_contact',
    header: 'Main contact',
    cell: (row) =>
      row.main_contact_id && (
        <Link className="link" to={`/contacts/${row.main_contact_id}`}>
          {row.main_contact_name}
        </Link>
      ),
  },
  {
    id: 'stage',
    header: 'Stage',
    width: '16%',
    cell: (row) => (
      <span className="flex gap-1.5">
        <StageChip stage={row.stage} />
        {row.late && <LateMark />}
      </span>
    ),
  },
  { id: 'value', header: 'Value', numeric: true, width: '10%', cell: (row) => formatMoney(row.value) },
  { id: 'probability', header: 'Probability', numeric: true, width: '10%', cell: (row) => `${row.probability}%` },
  { id: 'close_date', header: 'Close date', numeric: true, width: '11%', cell: (row) => formatDay(row.close_date) },
]

export function DealsPage() {
  const table = useTableState(columns)
  const query = useQuery(listDeals(table.state))
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<Deal>()
  const [deleting, setDeleting] = useState<Deal>()

  return (
    <Page
      fixed
      title="Deals"
      actions={
        <Button look="primary" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          Add deal
        </Button>
      }
    >
      <DataTable
        noun="deals"
        columns={columns}
        query={query}
        table={table}
        path={path}
        onEdit={setEditing}
        onDelete={setDeleting}
        empty={
          <EmptyState action={<Button onClick={() => setAdding(true)}>Add deal</Button>}>
            No deals yet. Add the first sale you're working on.
          </EmptyState>
        }
      />
      {adding && <DealForm onClose={() => setAdding(false)} />}
      {editing && <DealForm deal={editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteDeal deal={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  )
}
