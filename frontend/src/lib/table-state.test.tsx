import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { expect, test } from 'vitest'
import { readTableState, useTableState, writeTableState } from './table-state'

const COLUMNS = [{ id: 'name' }, { id: 'value' }]
const read = (address: string) => readTableState(new URLSearchParams(address), COLUMNS)

test('a plain address is the starting view', () => {
  expect(read('')).toEqual({ search: '', sort: 'name', dir: 'asc', page: 1, pageSize: 25, filter: '' })
  expect(writeTableState(read('')).toString()).toBe('')
})

test('everything is written to the address and read back', () => {
  const state = { search: 'a & b', sort: 'value', dir: 'desc', page: 3, pageSize: 50, filter: 'lead' } as const
  expect(readTableState(writeTableState(state), COLUMNS)).toEqual(state)
})

test('nonsense in the address is ignored', () => {
  expect(read('page=-1&size=7&dir=up')).toMatchObject({ page: 1, pageSize: 25, dir: 'asc' })
  expect(read('sort=bogus')).toMatchObject({ sort: 'name' })
  expect(read('page=x&size=1000')).toMatchObject({ page: 1, pageSize: 25 })
})

test('any change but a page turn goes back to page 1', () => {
  const { result } = renderHook(() => ({ ...useTableState(COLUMNS), address: useLocation().search }), {
    wrapper: ({ children }) => <MemoryRouter initialEntries={['/deals?page=4']}>{children}</MemoryRouter>,
  })
  act(() => result.current.change({ search: 'acme' }))
  expect(result.current.address).toBe('?search=acme')
  act(() => result.current.change({ page: 2 }))
  expect(result.current.address).toBe('?search=acme&page=2')
  act(() => result.current.sortBy('value'))
  expect(result.current.address).toBe('?search=acme&sort=value')
  act(() => result.current.sortBy('value'))
  expect(result.current.address).toBe('?search=acme&sort=value&dir=desc')
  act(() => result.current.sortBy('value'))
  expect(result.current.state.dir).toBe('asc')
})
