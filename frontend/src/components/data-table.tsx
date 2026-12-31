import { tableFeatures, useTable, type ColumnDef } from '@tanstack/react-table'
import type { UseQueryResult } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Ellipsis, Pencil, Search, Trash2, X } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { formatCount } from '@/lib/format'
import { PAGE_SIZES, type useTableState } from '@/lib/table-state'
import { TYPING_PAUSE } from '@/lib/use-debounced'
import { Button, IconButton } from './button'
import { Select } from './fields'
import { EmptyState, ErrorState, Placeholder } from './states'

export type Paged<Row> = { items: Row[]; total: number; page: number; page_size: number }

// Sorting and paging happen on the server, so the table needs no features of its own
const features = tableFeatures({})
type Features = typeof features

/** The id is the name the API sorts by. */
export type Column<Row> = {
  id: string
  header: string
  numeric?: boolean
  width?: string
  cell: (row: Row) => ReactNode
}

type DataTableProps<Row> = {
  /** What the table lists, such as "contacts" */
  noun: string
  columns: Column<Row>[]
  query: UseQueryResult<Paged<Row>>
  table: ReturnType<typeof useTableState>
  path: (row: Row) => string
  onEdit: (row: Row) => void
  onDelete: (row: Row) => void
  filter?: ReactNode
  /** Shown when there are no records at all */
  empty: ReactNode
}

const NO_ROWS: never[] = []

export function DataTable<Row extends { id: number; name: string }>({
  noun,
  columns,
  query,
  table: { state, change, sortBy },
  path,
  onEdit,
  onDelete,
  filter,
  empty,
}: DataTableProps<Row>) {
  const navigate = useNavigate()
  const { data, error, isPlaceholderData } = query
  const [definitions] = useState(() =>
    columns.map((column): ColumnDef<Features, Row> => ({
      id: column.id,
      header: column.header,
      cell: ({ row }) => column.cell(row.original),
    })),
  )
  const table = useTable({
    features,
    columns: definitions,
    data: data?.items ?? (NO_ROWS as Row[]),
    getRowId: (row) => String(row.id),
  })
  const look = Object.fromEntries(columns.map((column) => [column.id, column]))

  return (
    <section
      aria-label={`List of ${noun}`}
      className="flex min-h-0 flex-1 flex-col rounded-panel bg-panel pt-3.5 pb-2.5"
    >
      <div className="mb-2 flex items-center gap-4 px-4.5">
        <SearchBox noun={noun} value={state.search} onChange={(search) => change({ search })} />
        {filter}
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-auto px-2">
        <table className="w-full table-fixed border-separate border-spacing-0" aria-busy={!data || isPlaceholderData}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = state.sort === header.column.id
                  const Arrow = state.dir === 'asc' ? ArrowUp : ArrowDown
                  const { numeric, width } = look[header.column.id]
                  return (
                    <th
                      key={header.id}
                      style={{ width }}
                      aria-sort={sorted ? (state.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                      className={`sticky top-0 z-10 bg-panel py-1 ${numeric ? 'text-right' : 'text-left'}`}
                    >
                      <button
                        type="button"
                        onClick={() => sortBy(header.column.id)}
                        className={`inline-flex h-7 max-w-full items-center gap-1 rounded-control px-2.5 text-label font-medium hover:bg-page ${numeric ? 'flex-row-reverse' : ''} ${sorted ? 'text-ink' : 'text-muted'}`}
                      >
                        <span className="truncate">
                          <table.FlexRender header={header} />
                        </span>
                        <Arrow aria-hidden className={`size-3.5 shrink-0 ${sorted ? '' : 'invisible'}`} />
                      </button>
                    </th>
                  )
                })}
                <th className="sticky top-0 z-10 w-12 bg-panel">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {!data &&
              !error &&
              Array.from({ length: state.pageSize }, (_, index) => (
                <tr key={index}>
                  <td colSpan={columns.length + 1} className="h-10 px-2.5">
                    <Placeholder className="h-5" />
                  </td>
                </tr>
              ))}
            {data &&
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  className="group cursor-pointer"
                  onClick={(event) => {
                    // The row menu is drawn elsewhere on the page, but its clicks still arrive here
                    const target = event.target as Element
                    if (event.currentTarget.contains(target) && !target.closest('a, button'))
                      navigate(path(row.original))
                  }}
                >
                  {row.getAllCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={`h-10 truncate px-2.5 first:rounded-l-control group-hover:bg-page ${look[cell.column.id].numeric ? 'num text-right text-small' : ''}`}
                    >
                      <table.FlexRender cell={cell} />
                    </td>
                  ))}
                  <td className="rounded-r-control px-2.5 group-hover:bg-page">
                    <RowMenu
                      name={row.original.name}
                      onEdit={() => onEdit(row.original)}
                      onDelete={() => onDelete(row.original)}
                    />
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
        <div className="px-2.5">
          {error && !data && <ErrorState error={error} onRetry={() => query.refetch()} />}
          {data?.total === 0 &&
            (state.search ? (
              <EmptyState action={<Button onClick={() => change({ search: '' })}>Clear search</Button>}>
                No {noun} match "{state.search}".
              </EmptyState>
            ) : state.filter ? (
              <EmptyState action={<Button onClick={() => change({ filter: '' })}>Show all {noun}</Button>}>
                No {noun} have this status.
              </EmptyState>
            ) : (
              empty
            ))}
        </div>
      </div>

      <Footer data={data} pageSize={state.pageSize} change={change} />
    </section>
  )
}

function SearchBox({ noun, value, onChange }: { noun: string; value: string; onChange: (value: string) => void }) {
  const [text, setText] = useState(value)
  const [sent, setSent] = useState(value)
  const [seen, setSeen] = useState(value)

  // The address can change on its own, through the back button or "Clear search".
  // It also changes a moment after a search is sent, and that must not undo newer typing.
  if (value !== seen) {
    setSeen(value)
    setSent(value)
    if (value !== sent) setText(value)
  }

  const send = useEffectEvent(() => {
    setSent(text)
    onChange(text)
  })
  useEffect(() => {
    if (text === sent) return
    const timer = setTimeout(() => send(), TYPING_PAUSE)
    return () => clearTimeout(timer)
  }, [text, sent])

  return (
    <div className="flex h-9 w-72 items-center gap-2 rounded-control bg-page pr-1 pl-3 focus-within:ring-2 focus-within:ring-cerulean">
      <Search aria-hidden className="size-4 shrink-0 text-muted" />
      <input
        type="text"
        role="searchbox"
        aria-label={`Search ${noun}`}
        placeholder={`Search ${noun}`}
        autoComplete="off"
        className="min-w-0 flex-1 bg-transparent outline-none"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {text && (
        <IconButton label="Clear search text" className="text-muted" onClick={() => setText('')}>
          <X />
        </IconButton>
      )}
    </div>
  )
}

function RowMenu({ name, onEdit, onDelete }: { name: string; onEdit: () => void; onDelete: () => void }) {
  const item = 'flex h-8 items-center gap-2.5 rounded-chip px-2.5 outline-none data-highlighted:bg-page [&_svg]:size-4'
  return (
    <DropdownMenu.Root modal={false}>
      <DropdownMenu.Trigger asChild>
        <IconButton label={`Actions for ${name}`} className="text-muted">
          <Ellipsis />
        </IconButton>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-20 min-w-32 rounded-control bg-panel p-1 shadow-float"
        >
          <DropdownMenu.Item className={item} onSelect={onEdit}>
            <Pencil aria-hidden />
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.Item className={`${item} text-raspberry-deep`} onSelect={onDelete}>
            <Trash2 aria-hidden />
            Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

function Footer({
  data,
  pageSize,
  change,
}: {
  data: Paged<unknown> | undefined
  pageSize: number
  change: ReturnType<typeof useTableState>['change']
}) {
  const page = data?.page ?? 1
  const first = data?.total ? (page - 1) * data.page_size + 1 : 0
  const last = data ? Math.min(page * data.page_size, data.total) : 0
  return (
    <div className="mt-2 flex h-8 items-center justify-end gap-4 px-4.5 text-small text-muted">
      <div className="flex items-center gap-2">
        Rows
        <Select
          aria-label="Rows per page"
          className="h-8 w-20"
          value={String(pageSize)}
          options={PAGE_SIZES.map(String)}
          onChange={(size) => change({ pageSize: Number(size) })}
        />
      </div>
      <span className="num min-w-36 text-right" data-testid="range">
        {data && `${formatCount(first)}-${formatCount(last)} of ${formatCount(data.total)}`}
      </span>
      <div className="flex gap-1">
        <IconButton label="Previous page" disabled={page <= 1} onClick={() => change({ page: page - 1 })}>
          <ChevronLeft />
        </IconButton>
        <IconButton label="Next page" disabled={!data || last >= data.total} onClick={() => change({ page: page + 1 })}>
          <ChevronRight />
        </IconButton>
      </div>
    </div>
  )
}
