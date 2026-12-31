import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { Paged } from '@/components/data-table'
import { api, toQuery } from '@/lib/api'
import type { TableState } from '@/lib/table-state'
import type { Stage } from './stages'

export type Deal = {
  id: number
  name: string
  organization_id: number
  organization_name: string
  main_contact_id: number | null
  main_contact_name: string | null
  stage: Stage
  value: number
  probability: number
  close_date: string
  late: boolean
}

/** A deal as listed on the page of its organization or main contact */
export type RelatedDeal = Pick<Deal, 'id' | 'name' | 'stage' | 'value' | 'close_date' | 'late'>

export type DealValues = {
  name: string
  organization_id: number
  main_contact_id: number | null
  stage: Stage
  value: number
  probability: number
  close_date: string
}

export const dealKey = (id: number) => ['deals', 'detail', id]

export const listDeals = (state: TableState) =>
  queryOptions({
    queryKey: ['deals', 'list', state],
    queryFn: () =>
      api.get<Paged<Deal>>(
        `/deals${toQuery({ search: state.search, sort: state.sort, dir: state.dir, page: state.page, page_size: state.pageSize })}`,
      ),
    placeholderData: keepPreviousData,
  })

export const getDeal = (id: number) =>
  queryOptions({ queryKey: dealKey(id), queryFn: () => api.get<Deal>(`/deals/${id}`) })

export const saveDeal = (id: number | undefined, values: Partial<DealValues>) =>
  id === undefined ? api.post<Deal>('/deals', values) : api.patch<Deal>(`/deals/${id}`, values)

export const deleteDeal = (id: number) => api.delete(`/deals/${id}`)

export const getDealImpact = (id: number) => api.get<{ activities: number }>(`/deals/${id}/delete-impact`)
