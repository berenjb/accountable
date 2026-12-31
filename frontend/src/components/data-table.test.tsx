import { act, screen, waitFor, within } from '@testing-library/react'
import { useQuery } from '@tanstack/react-query'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test } from 'vitest'
import type { TableState } from '@/lib/table-state'
import { fakeApi, makeDeal, open, show } from '@/test-utils'
import { DataTable } from './data-table'

const user = userEvent.setup({ pointerEventsCheck: 0 })

/** A table whose address only changes when the test says so. */
function showSlowTable() {
  const searches: string[] = []
  let applySearch!: () => void
  function SlowTable() {
    const [state, setState] = useState<TableState>({
      search: '',
      sort: 'name',
      dir: 'asc',
      page: 1,
      pageSize: 25,
      filter: '',
    })
    const query = useQuery({ queryKey: ['none'], queryFn: () => ({ items: [], total: 0, page: 1, page_size: 25 }) })
    function change(changes: Partial<TableState>) {
      searches.push(changes.search ?? '')
      applySearch = () => setState((current) => ({ ...current, ...changes }))
    }
    return (
      <DataTable
        noun="contacts"
        columns={[]}
        query={query}
        table={{ state, change, sortBy: () => {} }}
        path={() => '/'}
        onEdit={() => {}}
        onDelete={() => {}}
        empty={null}
      />
    )
  }
  show(<SlowTable />)
  return { searches, applySearch: () => act(() => applySearch()) }
}

test('letters typed while a search is being applied are kept, and searched for next', async () => {
  const { searches, applySearch } = showSlowTable()
  const box = screen.getByRole('searchbox')
  await user.type(box, 'ab')
  await waitFor(() => expect(searches).toEqual(['ab']))
  expect(box).toHaveValue('ab')
  await user.type(box, 'c')
  applySearch()
  expect(box).toHaveValue('abc')
  await waitFor(() => expect(searches).toEqual(['ab', 'abc']))
})

const deals = Array.from({ length: 25 }, (_, index) => makeDeal(index + 1))
function openDeals() {
  const sent = fakeApi({
    'GET /deals': (_body, url) => ({
      body: {
        items: deals,
        total: 1060,
        page: Number(url.searchParams.get('page')),
        page_size: Number(url.searchParams.get('page_size')),
      },
    }),
    'GET /deals/1': () => ({ body: deals[0] }),
    'GET /deals/1/timeline': () => ({ body: { items: [], next: null } }),
  })
  return { router: open('/deals'), lastQuery: () => sent.at(-1)!.query }
}

test('a heading sorts by its column, then the other way', async () => {
  const { lastQuery } = openDeals()
  const heading = await screen.findByRole('columnheader', { name: 'Value' })
  await user.click(screen.getByRole('button', { name: 'Value' }))
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'value', dir: 'asc' }))
  expect(heading).toHaveAttribute('aria-sort', 'ascending')
  await user.click(screen.getByRole('button', { name: 'Value' }))
  await waitFor(() => expect(lastQuery()).toMatchObject({ sort: 'value', dir: 'desc' }))
  expect(heading).toHaveAttribute('aria-sort', 'descending')
  expect(screen.getByRole('columnheader', { name: 'Name' })).not.toHaveAttribute('aria-sort')
})

test('pages turn both ways, and stop at the first', async () => {
  const { lastQuery } = openDeals()
  expect(await screen.findByText('1-25 of 1,060')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Next page' }))
  expect(await screen.findByText('26-50 of 1,060')).toBeVisible()
  expect(lastQuery()).toMatchObject({ page: '2' })
  await user.click(screen.getByRole('button', { name: 'Previous page' }))
  expect(await screen.findByText('1-25 of 1,060')).toBeVisible()
})

test('the last page is as long as what is left', async () => {
  const { router } = openDeals()
  await act(() => router.navigate('/deals?page=43'))
  expect(await screen.findByText('1,051-1,060 of 1,060')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Next page' })).toBeDisabled()
})

test('more rows can be shown on a page', async () => {
  const { lastQuery } = openDeals()
  await screen.findByText('1-25 of 1,060')
  await user.click(screen.getByRole('combobox', { name: 'Rows per page' }))
  await user.click(await screen.findByRole('option', { name: '50' }))
  expect(await screen.findByText('1-50 of 1,060')).toBeVisible()
  expect(lastQuery()).toMatchObject({ page_size: '50' })
})

test('a search is sent once typing stops, and can be cleared', async () => {
  const { router, lastQuery } = openDeals()
  await user.type(screen.getByRole('searchbox'), 'acme')
  await waitFor(() => expect(lastQuery()).toMatchObject({ search: 'acme' }))
  await user.click(screen.getByRole('button', { name: 'Clear search text' }))
  await waitFor(() => expect(router.state.location.search).toBe(''))
  expect(screen.getByRole('searchbox')).toHaveValue('')
})

test('a click on a row opens it, but one on its menu does not', async () => {
  const { router } = openDeals()
  await user.click(await screen.findByRole('button', { name: 'Actions for Deal 1' }))
  await user.keyboard('{Escape}')
  expect(router.state.location.pathname).toBe('/deals')
  const row = screen.getByRole('link', { name: 'Deal 1' }).closest('tr')!
  await user.click(within(row).getByText('$1,000'))
  expect(router.state.location.pathname).toBe('/deals/1')
})
