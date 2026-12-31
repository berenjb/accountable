import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '@/components/button'
import { DataTable, type Column } from '@/components/data-table'
import { Page } from '@/components/page'
import { EmptyState } from '@/components/states'
import { formatCount, formatMoney } from '@/lib/format'
import { useTableState } from '@/lib/table-state'
import { listOrganizations, type OrganizationRow } from './api'
import { DeleteOrganization } from './delete-organization'
import { OrganizationForm } from './organization-form'
import { Website } from './website'

const path = (row: { id: number }) => `/organizations/${row.id}`

const columns: Column<OrganizationRow>[] = [
  {
    id: 'name',
    header: 'Name',
    width: '24%',
    cell: (row) => (
      <Link className="font-medium hover:underline" to={path(row)}>
        {row.name}
      </Link>
    ),
  },
  { id: 'industry', header: 'Industry', cell: (row) => row.industry },
  { id: 'website', header: 'Website', width: '24%', cell: (row) => <Website address={row.website} /> },
  { id: 'contacts', header: 'Contacts', numeric: true, width: '10%', cell: (row) => formatCount(row.contacts) },
  { id: 'open_deals', header: 'Open deals', numeric: true, width: '11%', cell: (row) => formatCount(row.open_deals) },
  { id: 'open_value', header: 'Open value', numeric: true, width: '12%', cell: (row) => formatMoney(row.open_value) },
]

export function OrganizationsPage() {
  const table = useTableState(columns)
  const query = useQuery(listOrganizations(table.state))
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<OrganizationRow>()
  const [deleting, setDeleting] = useState<OrganizationRow>()

  return (
    <Page
      fixed
      title="Organizations"
      actions={
        <Button look="primary" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          Add organization
        </Button>
      }
    >
      <DataTable
        noun="organizations"
        columns={columns}
        query={query}
        table={table}
        path={path}
        onEdit={setEditing}
        onDelete={setDeleting}
        empty={
          <EmptyState action={<Button onClick={() => setAdding(true)}>Add organization</Button>}>
            No organizations yet. Add the first company you do business with.
          </EmptyState>
        }
      />
      {adding && <OrganizationForm onClose={() => setAdding(false)} />}
      {editing && <OrganizationForm organization={editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteOrganization organization={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  )
}
