import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from 'sonner'
import { vi } from 'vitest'
import { routes } from './App'
import type { Entry } from './features/activities/api'
import type { Deal } from './features/deals/api'
import type { Stage } from './features/deals/stages'
import { createQueryClient } from './lib/queries'

type Reply = { status?: number; body?: unknown } | Promise<{ status?: number; body?: unknown }>
type Body = Record<string, unknown> | undefined
type Handler = (body: Body, url: URL) => Reply

/** Answers requests such as "GET /contacts" and keeps a list of what was sent. */
export function fakeApi(handlers: Record<string, Handler>) {
  const sent: { request: string; body: Body; query: Record<string, string> }[] = []
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    const url = new URL(input, 'http://localhost')
    const request = `${init.method ?? 'GET'} ${url.pathname.replace('/api', '')}`
    const body: Body = init.body ? JSON.parse(String(init.body)) : undefined
    sent.push({ request, body, query: Object.fromEntries(url.searchParams) })
    if (!handlers[request]) throw new Error(`No reply set up for ${request}`)
    const { status = 200, body: answer } = await handlers[request](body, url)
    return new Response(status === 204 ? null : JSON.stringify(answer), { status })
  })
  return sent
}

/** Shows one piece of the screen, with what it needs around it. */
export function show(element: ReactNode) {
  const router = createMemoryRouter([{ path: '*', element }])
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  )
}

/** Shows the whole app at an address. */
export function open(address: string) {
  const router = createMemoryRouter(routes, { initialEntries: [address] })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>,
  )
  return router
}

export const makeDeal = (id: number, stage: Stage = 'New', changes: Partial<Deal> = {}): Deal => ({
  id,
  name: `Deal ${id}`,
  organization_id: 1,
  organization_name: 'Acme',
  main_contact_id: null,
  main_contact_name: null,
  stage,
  value: 1000,
  probability: 10,
  close_date: '2099-01-01',
  late: false,
  ...changes,
})

export const makeEntry = (id: number, changes: Partial<Entry> = {}): Entry => ({
  id,
  kind: 'Call',
  description: `Entry ${id}`,
  // No time zone, so it reads as 9:00 AM wherever the tests run
  occurred_at: '2026-03-01T09:00:00',
  follow_up_date: null,
  done: false,
  contact_id: 1,
  contact_name: 'Dana',
  deal_id: null,
  deal_name: null,
  ...changes,
})

/** One page of a table, as the API sends it. */
export const pageOf = <Row,>(items: Row[], total = items.length) => ({ items, total, page: 1, page_size: 25 })

export const NO_TIMELINE = { items: [], next: null }
