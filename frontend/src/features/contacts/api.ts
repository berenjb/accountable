import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { Paged } from '@/components/data-table'
import type { RelatedDeal } from '@/features/deals/api'
import { api, toQuery } from '@/lib/api'
import type { TableState } from '@/lib/table-state'

export const CONTACT_STATUSES = ['Lead', 'Qualified', 'Customer'] as const
export type ContactStatus = (typeof CONTACT_STATUSES)[number]

export type ContactRow = {
  id: number
  name: string
  organization_id: number | null
  organization_name: string | null
  job_title: string | null
  email: string | null
  phone: string | null
  status: ContactStatus
}

export type ContactPageData = Paged<ContactRow> & { status_counts: Record<ContactStatus | 'All', number> }

export type Contact = ContactRow & { deals: RelatedDeal[] }

export type ContactValues = {
  name: string
  email: string
  phone: string
  job_title: string
  organization_id: number | null
  status: ContactStatus
}

export const contactKey = (id: number) => ['contacts', 'detail', id]

/** The status in the address, if it is one. Anything else in there means no filter. */
export const toStatus = (filter: string): ContactStatus | undefined =>
  CONTACT_STATUSES.find((status) => status.toLowerCase() === filter)

export const listContacts = (state: TableState) =>
  queryOptions({
    queryKey: ['contacts', 'list', state],
    queryFn: () =>
      api.get<ContactPageData>(
        `/contacts${toQuery({ search: state.search, status: toStatus(state.filter), sort: state.sort, dir: state.dir, page: state.page, page_size: state.pageSize })}`,
      ),
    placeholderData: keepPreviousData,
  })

export const getContact = (id: number) =>
  queryOptions({ queryKey: contactKey(id), queryFn: () => api.get<Contact>(`/contacts/${id}`) })

/** Lists the organization's own contacts before everyone else. */
export const searchContacts = async (text: string, organizationId?: number) => {
  const found = await api.get<ContactPageData>(
    `/contacts${toQuery({ search: text, organization_first: organizationId, page_size: 20 })}`,
  )
  return found.items.map(({ id, name, organization_name }) => ({ id, name, detail: organization_name }))
}

export const saveContact = (id: number | undefined, values: ContactValues) =>
  id === undefined ? api.post<Contact>('/contacts', values) : api.patch<Contact>(`/contacts/${id}`, values)

export const deleteContact = (id: number) => api.delete(`/contacts/${id}`)

export const getContactImpact = (id: number) =>
  api.get<{ activities: number; deals: number }>(`/contacts/${id}/delete-impact`)
