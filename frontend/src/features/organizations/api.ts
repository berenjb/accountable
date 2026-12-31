import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { Paged } from '@/components/data-table'
import type { ContactStatus } from '@/features/contacts/api'
import type { RelatedDeal } from '@/features/deals/api'
import { api, toQuery } from '@/lib/api'
import type { TableState } from '@/lib/table-state'

export type OrganizationRow = {
  id: number
  name: string
  industry: string | null
  website: string | null
  notes: string | null
  contacts: number
  open_deals: number
  open_value: number
}

export type OrganizationContact = { id: number; name: string; job_title: string | null; status: ContactStatus }

export type Organization = {
  id: number
  name: string
  website: string | null
  industry: string | null
  notes: string | null
  contacts: OrganizationContact[]
  deals: RelatedDeal[]
}

export type OrganizationValues = { name: string; website: string; industry: string; notes: string }

export const organizationKey = (id: number) => ['organizations', 'detail', id]

export const listOrganizations = (state: TableState) =>
  queryOptions({
    queryKey: ['organizations', 'list', state],
    queryFn: () =>
      api.get<Paged<OrganizationRow>>(
        `/organizations${toQuery({ search: state.search, sort: state.sort, dir: state.dir, page: state.page, page_size: state.pageSize })}`,
      ),
    placeholderData: keepPreviousData,
  })

export const getOrganization = (id: number) =>
  queryOptions({ queryKey: organizationKey(id), queryFn: () => api.get<Organization>(`/organizations/${id}`) })

export const listIndustries = queryOptions({
  queryKey: ['organizations', 'industries'],
  queryFn: () => api.get<string[]>('/industries'),
})

export const searchOrganizations = async (text: string) => {
  const found = await api.get<Paged<OrganizationRow>>(`/organizations${toQuery({ search: text, page_size: 20 })}`)
  return found.items.map(({ id, name, industry }) => ({ id, name, detail: industry }))
}

export const saveOrganization = (id: number | undefined, values: OrganizationValues) =>
  id === undefined
    ? api.post<Organization>('/organizations', values)
    : api.patch<Organization>(`/organizations/${id}`, values)

export const deleteOrganization = (id: number) => api.delete(`/organizations/${id}`)

export const getOrganizationImpact = (id: number) =>
  api.get<{ contacts: number; deals: number; activities: number }>(`/organizations/${id}/delete-impact`)
