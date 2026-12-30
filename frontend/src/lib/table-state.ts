import { useCallback, useMemo } from 'react'
import { useSearchParams } from 'react-router'

export const PAGE_SIZES = [25, 50, 100]

export type TableState = {
  search: string
  sort: string
  dir: 'asc' | 'desc'
  page: number
  pageSize: number
  filter: string
}

const START: TableState = { search: '', sort: 'name', dir: 'asc', page: 1, pageSize: 25, filter: '' }

export function readTableState(params: URLSearchParams): TableState {
  const page = Number(params.get('page'))
  const pageSize = Number(params.get('size'))
  return {
    search: params.get('search') ?? START.search,
    sort: params.get('sort') ?? START.sort,
    dir: params.get('dir') === 'desc' ? 'desc' : 'asc',
    page: Number.isInteger(page) && page > 0 ? page : START.page,
    pageSize: PAGE_SIZES.includes(pageSize) ? pageSize : START.pageSize,
    filter: params.get('filter') ?? START.filter,
  }
}

/** Leaves out whatever is at its starting value, so plain addresses stay plain. */
export function writeTableState(state: TableState): URLSearchParams {
  const params = new URLSearchParams()
  if (state.search) params.set('search', state.search)
  if (state.filter) params.set('filter', state.filter)
  if (state.sort !== START.sort) params.set('sort', state.sort)
  if (state.dir !== START.dir) params.set('dir', state.dir)
  if (state.page !== START.page) params.set('page', String(state.page))
  if (state.pageSize !== START.pageSize) params.set('size', String(state.pageSize))
  return params
}

/** A table's search, sort, page and filter, kept in the address. */
export function useTableState() {
  const [params, setParams] = useSearchParams()
  const state = useMemo(() => readTableState(params), [params])

  const change = useCallback(
    (changes: Partial<TableState>) => {
      setParams(
        // Any change except turning the page starts again from page 1
        (current) => writeTableState({ ...readTableState(current), page: 1, ...changes }),
        // Typing a search shouldn't fill up the back button with every few letters
        { replace: 'search' in changes },
      )
    },
    [setParams],
  )

  const sortBy = useCallback(
    (column: string) => change({ sort: column, dir: state.sort === column && state.dir === 'asc' ? 'desc' : 'asc' }),
    [change, state.sort, state.dir],
  )

  return { state, change, sortBy }
}
