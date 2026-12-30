import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { fakeApi, open } from './test-utils'

const user = userEvent.setup({ pointerEventsCheck: 0 })
const NO_CONTACTS = { items: [], total: 0, page: 1, page_size: 25, status_counts: { All: 0, Lead: 0, Qualified: 0, Customer: 0 } }
const never = () => new Promise<never>(() => {})

test.each([['/contacts', 'GET /contacts'], ['/', 'GET /dashboard'], ['/deals/1', 'GET /deals/1']])(
  '%s shows placeholders while it loads',
  (address, request) => {
    fakeApi({ [request]: never })
    open(address)
    expect(screen.getAllByTestId('placeholder').length).toBeGreaterThan(2)
  },
)

test('an empty table offers the next step', async () => {
  fakeApi({ 'GET /contacts': () => ({ body: NO_CONTACTS }) })
  open('/contacts')
  expect(await screen.findByText(/No contacts yet/)).toBeVisible()
  expect(screen.getByTestId('range')).toHaveTextContent('0-0 of 0')
})

test('no matches says so, and the search can be cleared', async () => {
  fakeApi({ 'GET /contacts': () => ({ body: NO_CONTACTS }) })
  const router = open('/contacts?search=zebra')
  expect(await screen.findByText('No contacts match "zebra".')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Clear search' }))
  await waitFor(() => expect(router.state.location.search).toBe(''))
  expect(screen.getByRole('searchbox')).toHaveValue('')
})

test('a failure says what went wrong and can be tried again', async () => {
  let working = false
  vi.stubGlobal('fetch', async () => {
    if (!working) throw new TypeError('Failed to fetch')
    return new Response(JSON.stringify(NO_CONTACTS))
  })
  open('/contacts')
  expect(await screen.findByRole('alert')).toHaveTextContent("Accountable isn't responding. Check that it's still running.")
  working = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText(/No contacts yet/)).toBeVisible()
})

test('a record that no longer exists links back to its table', async () => {
  const sent = fakeApi({ 'GET /contacts/9': () => ({ status: 404, body: { message: 'This contact no longer exists' } }) })
  open('/contacts/9')
  expect(await screen.findByText('This contact no longer exists.')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Go to contacts' })).toHaveAttribute('href', '/contacts')
  expect(sent).toHaveLength(1)
})

test('an address that leads nowhere', () => {
  open('/nowhere')
  expect(screen.getByRole('heading', { name: 'Page not found' })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Go to the dashboard' })).toHaveAttribute('href', '/')
})
