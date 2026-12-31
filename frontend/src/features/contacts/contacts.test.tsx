import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { fakeApi, makeDeal, NO_TIMELINE, open, pageOf } from '@/test-utils'
import type { Contact, ContactRow } from './api'

const user = userEvent.setup({ pointerEventsCheck: 0 })
const dana: ContactRow = {
  id: 1,
  name: 'Dana',
  organization_id: 3,
  organization_name: 'Acme',
  job_title: 'Buyer',
  email: 'dana@acme.example',
  phone: '555 0100',
  status: 'Qualified',
}
const sam: ContactRow = {
  id: 2,
  name: 'Sam',
  organization_id: null,
  organization_name: null,
  job_title: null,
  email: null,
  phone: null,
  status: 'Lead',
}
const contactsPage = (items: ContactRow[]) => ({
  body: { ...pageOf(items), status_counts: { All: 1300, Lead: 1200, Qualified: 100, Customer: 0 } },
})

test('the table links to the organization and email, and leaves blanks empty', async () => {
  fakeApi({ 'GET /contacts': () => contactsPage([dana, sam]) })
  open('/contacts')
  expect(await screen.findByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/3')
  expect(screen.getByRole('link', { name: 'dana@acme.example' })).toHaveAttribute('href', 'mailto:dana@acme.example')
  const blank = within(screen.getByRole('link', { name: 'Sam' }).closest('tr')!)
  expect(blank.getAllByRole('link')).toHaveLength(1)
})

test('the status filter shows its counts and asks for that status only', async () => {
  const sent = fakeApi({
    'GET /contacts': (_body, url) => contactsPage(url.searchParams.get('status') === 'Customer' ? [] : [dana]),
  })
  const router = open('/contacts')
  const filter = within(screen.getByRole('group', { name: 'Filter by status' }))
  expect(await filter.findByRole('button', { name: /Lead\s*1,200/ })).toHaveAttribute('aria-pressed', 'false')
  await user.click(filter.getByRole('button', { name: /Customer/ }))
  expect(await screen.findByText('No contacts have this status.')).toBeVisible()
  expect(filter.getByRole('button', { name: /Customer/ })).toHaveAttribute('aria-pressed', 'true')
  expect(router.state.location.search).toBe('?filter=customer')
  expect(sent.at(-1)!.query).toMatchObject({ status: 'Customer' })
  await user.click(screen.getByRole('button', { name: 'Show all contacts' }))
  expect(await screen.findByRole('link', { name: 'Dana' })).toBeVisible()
  expect(router.state.location.search).toBe('')
})

test('a contact added under a filter starts with that status', async () => {
  fakeApi({ 'GET /contacts': () => contactsPage([]) })
  open('/contacts?filter=customer')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(screen.getByRole('combobox', { name: 'Status' })).toHaveTextContent('Customer')
})

test('editing from the table keeps what is not changed', async () => {
  const sent = fakeApi({
    'GET /contacts': () => contactsPage([dana]),
    'PATCH /contacts/1': (body) => ({ body: { ...dana, ...body } }),
  })
  open('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Actions for Dana' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))
  await user.clear(screen.getByLabelText('Phone'))
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Dana was saved')).toBeInTheDocument()
  expect(sent.find(({ request }) => request === 'PATCH /contacts/1')!.body).toEqual({
    name: 'Dana',
    job_title: 'Buyer',
    organization_id: 3,
    email: 'dana@acme.example',
    phone: '',
    status: 'Qualified',
  })
})

test('a delete that fails says why and keeps the contact', async () => {
  fakeApi({
    'GET /contacts': () => contactsPage([dana]),
    'GET /contacts/1/delete-impact': () => ({ body: { activities: 2, deals: 0 } }),
    'DELETE /contacts/1': () => ({ status: 500, body: { message: 'Something went wrong' } }),
  })
  open('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Actions for Dana' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  expect(await screen.findByText('This also deletes the 2 activities logged on them.')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('Something went wrong')).toBeInTheDocument()
  expect(screen.getByRole('dialog', { name: 'Delete Dana?' })).toBeVisible()
})

test('nothing can be deleted until the dialog can say what goes with it', async () => {
  let working = false
  fakeApi({
    'GET /contacts': () => contactsPage([dana]),
    'GET /contacts/1/delete-impact': () =>
      working ? { body: { activities: 0, deals: 0 } } : { status: 400, body: { message: 'Not now' } },
  })
  open('/contacts')
  await user.click(await screen.findByRole('button', { name: 'Actions for Dana' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Not now')
  expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  working = true
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('They have no activities or deals.')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
})

test("a contact's page shows their details and the deals they are the main contact on", async () => {
  const contact: Contact = { ...dana, deals: [makeDeal(7, 'Won', { name: 'Renewal' })] }
  fakeApi({
    'GET /contacts/1': () => ({ body: contact }),
    'GET /contacts/1/timeline': () => ({ body: NO_TIMELINE }),
  })
  open('/contacts/1')
  expect(await screen.findByRole('heading', { name: 'Dana', level: 1 })).toBeVisible()
  expect(screen.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/3')
  expect(screen.getByRole('link', { name: 'dana@acme.example' })).toHaveAttribute('href', 'mailto:dana@acme.example')
  expect(screen.getByText('555 0100')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/7')
  expect(screen.queryByText('Late')).not.toBeInTheDocument()
})

test('a contact can be edited, then deleted, from their page', async () => {
  let saved: Contact = { ...sam, deals: [] }
  fakeApi({
    'GET /contacts': () => contactsPage([]),
    'GET /contacts/2': () => ({ body: saved }),
    'GET /contacts/2/timeline': () => ({ body: NO_TIMELINE }),
    'GET /contacts/2/delete-impact': () => ({ body: { activities: 0, deals: 0 } }),
    'PATCH /contacts/2': (body) => ({ body: (saved = { ...saved, ...body }) }),
    'DELETE /contacts/2': () => ({ status: 204 }),
  })
  const router = open('/contacts/2')
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.type(screen.getByLabelText('Job title'), 'Director')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Director')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('dialog'))
  await dialog.findByText('They have no activities or deals.')
  await user.click(dialog.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/contacts'))
})
