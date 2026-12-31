import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { isoDayFromToday } from '@/lib/format'
import { fakeApi, makeEntry, NO_TIMELINE, show } from '@/test-utils'
import type { Entry } from './api'
import { Timeline } from './timeline'

const user = userEvent.setup({ pointerEventsCheck: 0 })

/** A timeline that keeps what is changed on its one entry. */
function entryApi(entry: Entry) {
  let items = [entry]
  return fakeApi({
    'GET /deals/2/timeline': () => ({ body: { items, next: null } }),
    'PATCH /activities/1': (body) => {
      items = [{ ...items[0], ...body }]
      return { body: items[0] }
    },
    'DELETE /activities/1': () => {
      items = []
      return { status: 204 }
    },
  })
}

test('each entry says what happened, with whom and when', async () => {
  const onDeal = { contact_id: null, deal_id: 2, deal_name: 'Renewal' }
  fakeApi({
    'GET /organizations/1/timeline': () => ({
      body: {
        items: [
          makeEntry(1, { kind: 'Call' }),
          makeEntry(2, { kind: 'Email' }),
          makeEntry(3, { kind: 'Note', ...onDeal }),
          makeEntry(4, { kind: 'Call', ...onDeal }),
          makeEntry(5, { kind: 'Stage change', ...onDeal }),
        ],
        next: null,
      },
    }),
  })
  show(<Timeline of="organizations" id={1} />)
  const entries = await screen.findAllByRole('listitem')
  const titles = ['Call with Dana', 'Email to Dana', 'Note on Renewal', 'Call on Renewal', 'Renewal']
  titles.forEach((title, index) => expect(entries[index]).toHaveTextContent(new RegExp(`^\\s*${title}`)))
  expect(within(entries[0]).getByRole('link', { name: 'Dana' })).toHaveAttribute('href', '/contacts/1')
  expect(within(entries[2]).getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/2')
  expect(within(entries[0]).getByText('Mar 1, 2026, 9:00 AM')).toBeVisible()
  expect(within(entries[0]).getByRole('button', { name: 'Edit activity' })).toBeInTheDocument()
  expect(within(entries[4]).queryByRole('button')).not.toBeInTheDocument()
})

test('older entries are added below when asked for', async () => {
  const sent = fakeApi({
    'GET /deals/2/timeline': (_body, url) => ({
      body: url.searchParams.has('before')
        ? { items: [makeEntry(1)], next: null }
        : { items: [makeEntry(2)], next: 'marker' },
    }),
  })
  show(<Timeline of="deals" id={2} />)
  await user.click(await screen.findByRole('button', { name: 'Show older entries' }))
  expect(await screen.findByText('Entry 1')).toBeVisible()
  expect(screen.getByText('Entry 2')).toBeVisible()
  expect(sent.at(-1)!.query).toEqual({ before: 'marker' })
  expect(screen.queryByRole('button', { name: 'Show older entries' })).not.toBeInTheDocument()
})

test('a timeline that fails can be tried again', async () => {
  let working = false
  fakeApi({
    'GET /contacts/1/timeline': () =>
      working ? { body: NO_TIMELINE } : { status: 400, body: { message: 'Something went wrong' } },
  })
  show(<Timeline of="contacts" id={1} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong')
  working = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText(/Log the first note, call or email above/)).toBeVisible()
})

test.each([
  ['contacts', { contact_id: 1 }],
  ['deals', { deal_id: 1 }],
] as const)('what is logged on %s belongs to that record', async (of, record) => {
  const items: Entry[] = []
  const sent = fakeApi({
    [`GET /${of}/1/timeline`]: () => ({ body: { items, next: null } }),
    'POST /activities': (body) => {
      items.push(makeEntry(1, body))
      return { status: 201, body: items[0] }
    },
  })
  show(<Timeline of={of} id={1} />)
  await user.type(screen.getByLabelText(/Description/), 'Left a message')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(
    await within(screen.getByRole('list', { name: 'Timeline entries' })).findByText('Left a message'),
  ).toBeVisible()
  expect(screen.getByText('Note was logged')).toBeInTheDocument()
  expect(sent.find(({ request }) => request === 'POST /activities')!.body).toEqual({
    ...record,
    kind: 'Note',
    description: 'Left a message',
    follow_up_date: null,
  })
})

test('an entry is edited in place', async () => {
  entryApi(makeEntry(1))
  show(<Timeline of="deals" id={2} />)
  await user.click(await screen.findByRole('button', { name: 'Edit activity' }))
  const entry = within(screen.getByRole('list', { name: 'Timeline entries' }))
  await user.type(entry.getByLabelText(/Description/), ' changed')
  await user.click(entry.getByRole('button', { name: 'Save' }))
  expect(await entry.findByText('Entry 1 changed')).toBeVisible()
  expect(entry.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
  expect(screen.getByText('Call was saved')).toBeInTheDocument()
})

test('a follow-up is marked done, and not done again', async () => {
  const sent = entryApi(makeEntry(1, { follow_up_date: isoDayFromToday(-1) }))
  show(<Timeline of="deals" id={2} />)
  await user.click(await screen.findByRole('checkbox', { name: /^Follow up, due .*Overdue$/ }))
  expect(await screen.findByText('Marked done')).toBeInTheDocument()
  const done = await screen.findByRole('checkbox', { name: /^Followed up, due/ })
  expect(done).toBeChecked()
  expect(screen.queryByText('Overdue')).not.toBeInTheDocument()
  await waitFor(() => expect(done).toBeEnabled())
  await user.click(done)
  expect(await screen.findByText('Marked not done')).toBeInTheDocument()
  const changes = sent.filter(({ request }) => request === 'PATCH /activities/1')
  expect(changes.map(({ body }) => body)).toEqual([{ done: true }, { done: false }])
})

test.each([
  [null, 'It is removed from every timeline it appears in.'],
  ['2099-01-01', 'Its follow-up goes with it.'],
])('deleting an entry with the follow-up %s says what goes', async (follow_up_date, consequence) => {
  entryApi(makeEntry(1, { follow_up_date }))
  show(<Timeline of="deals" id={2} />)
  await user.click(await screen.findByRole('button', { name: 'Delete activity' }))
  const dialog = within(screen.getByRole('dialog', { name: 'Delete this call?' }))
  expect(await dialog.findByText(consequence)).toBeVisible()
  await user.click(dialog.getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('Call was deleted')).toBeInTheDocument()
  await waitFor(() => expect(screen.queryByText('Entry 1')).not.toBeInTheDocument())
})
