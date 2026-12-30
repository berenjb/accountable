import { infiniteQueryOptions } from '@tanstack/react-query'
import { api, toQuery } from '@/lib/api'

export const LOGGED_KINDS = ['Note', 'Call', 'Email'] as const
export type LoggedKind = (typeof LOGGED_KINDS)[number]
export type Kind = LoggedKind | 'Stage change' | 'Became a customer'

export type Entry = {
  id: number
  kind: Kind
  description: string
  occurred_at: string
  follow_up_date: string | null
  done: boolean
  contact_id: number | null
  contact_name: string | null
  deal_id: number | null
  deal_name: string | null
}

export type TimelineOf = 'organizations' | 'contacts' | 'deals'

export type ActivityValues = {
  kind: LoggedKind
  description: string
  /** Left out means now, or no change */
  occurred_at?: string
  follow_up_date: string | null
}

export const isLogged = (entry: Entry): entry is Entry & { kind: LoggedKind } =>
  (LOGGED_KINDS as readonly string[]).includes(entry.kind)

export const getTimeline = (of: TimelineOf, id: number) =>
  infiniteQueryOptions({
    queryKey: [of, 'detail', id, 'timeline'],
    queryFn: ({ pageParam }) =>
      api.get<{ items: Entry[]; next: string | null }>(`/${of}/${id}/timeline${toQuery({ before: pageParam })}`),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next,
  })

export const logActivity = (on: { contact_id: number } | { deal_id: number }, values: ActivityValues) =>
  api.post<Entry>('/activities', { ...on, ...values })

export const changeActivity = (id: number, changes: Partial<ActivityValues & { done: boolean }>) =>
  api.patch<Entry>(`/activities/${id}`, changes)

export const deleteActivity = (id: number) => api.delete(`/activities/${id}`)
