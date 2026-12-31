import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { fakeApi, makeDeal, NO_TIMELINE, open, pageOf } from '@/test-utils'
import type { Organization, OrganizationRow } from './api'

const user = userEvent.setup({ pointerEventsCheck: 0 })
const row: OrganizationRow = {
  id: 1,
  name: 'Acme',
  industry: 'Retail',
  website: 'https://acme.example',
  notes: 'Met at a fair',
  contacts: 1200,
  open_deals: 3,
  open_value: 45_000,
}
const acme: Organization = {
  id: 1,
  name: 'Acme',
  industry: 'Retail',
  website: 'https://acme.example',
  notes: null,
  contacts: [{ id: 4, name: 'Dana', job_title: 'Buyer', status: 'Customer' }],
  deals: [makeDeal(7, 'Proposal', { name: 'Renewal', value: 12_500, late: true })],
}
const record = {
  'GET /organizations/1': () => ({ body: acme }),
  'GET /organizations/1/timeline': () => ({ body: NO_TIMELINE }),
}

test('the table shows each organization, with its website in a new tab', async () => {
  fakeApi({ 'GET /organizations': () => ({ body: pageOf([row]) }) })
  open('/organizations')
  expect(await screen.findByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/1')
  for (const text of ['Retail', '1,200', '3', '$45,000']) expect(screen.getByRole('cell', { name: text })).toBeVisible()
  const website = screen.getByRole('link', { name: 'acme.example' })
  expect(website).toHaveAttribute('href', 'https://acme.example')
  expect(website).toHaveAttribute('target', '_blank')
})

test('adding the first organization from the empty table', async () => {
  const rows: OrganizationRow[] = []
  const sent = fakeApi({
    'GET /organizations': () => ({ body: pageOf(rows) }),
    'GET /industries': () => ({ body: ['Retail'] }),
    'POST /organizations': (body) => {
      rows.push({ ...row, name: String(body!.name) })
      return { status: 201, body: rows[0] }
    },
  })
  open('/organizations')
  const empty = (await screen.findByText(/No organizations yet/)).parentElement!
  await user.click(within(empty).getByRole('button', { name: 'Add organization' }))
  const form = within(screen.getByRole('dialog'))
  await user.click(form.getByRole('button', { name: 'Add organization' }))
  expect(await form.findByText('Enter a name')).toBeVisible()
  await user.type(form.getByLabelText(/Name/), ' Globex ')
  await user.type(form.getByLabelText('Industry'), 'Energy')
  await user.click(form.getByRole('button', { name: 'Add organization' }))
  expect(await screen.findByRole('link', { name: 'Globex' })).toBeVisible()
  expect(screen.getByText('Globex was added')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(sent.filter(({ request }) => request === 'POST /organizations').map(({ body }) => body)).toEqual([
    { name: 'Globex', website: '', industry: 'Energy', notes: '' },
  ])
})

test('editing from the table starts with what is saved, and shows what the server turns down', async () => {
  const sent = fakeApi({
    'GET /organizations': () => ({ body: pageOf([row]) }),
    'GET /industries': () => ({ body: [] }),
    'PATCH /organizations/1': () => ({
      status: 422,
      body: { message: 'Some details need fixing', fields: { website: 'Enter a web address' } },
    }),
  })
  open('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Actions for Acme' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))
  const website = screen.getByLabelText('Website')
  expect(website).toHaveValue('https://acme.example')
  expect(screen.getByLabelText('Notes')).toHaveValue('Met at a fair')
  await user.clear(website)
  await user.type(website, 'nope')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Enter a web address')).toBeVisible()
  expect(website).toHaveAccessibleDescription('Enter a web address')
  expect(sent.at(-1)!.body).toEqual({ name: 'Acme', website: 'nope', industry: 'Retail', notes: 'Met at a fair' })
})

test('deleting from the table says what goes with it first', async () => {
  let rows = [row]
  fakeApi({
    'GET /organizations': () => ({ body: pageOf(rows) }),
    'GET /organizations/1/delete-impact': () => ({ body: { contacts: 1, deals: 2, activities: 0 } }),
    'DELETE /organizations/1': () => {
      rows = []
      return { status: 204 }
    },
  })
  open('/organizations')
  await user.click(await screen.findByRole('button', { name: 'Actions for Acme' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  expect(await screen.findByText(/This also deletes its 2 deals. Its 1 contact is kept/)).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText('Acme was deleted')).toBeInTheDocument()
  expect(await screen.findByText(/No organizations yet/)).toBeVisible()
})

test('the page lists its contacts and deals, and says what is missing', async () => {
  fakeApi(record)
  open('/organizations/1')
  const contacts = within(await screen.findByRole('region', { name: 'Contacts' }))
  expect(contacts.getByRole('link', { name: 'Dana' })).toHaveAttribute('href', '/contacts/4')
  expect(contacts.getByText('Buyer')).toBeVisible()
  expect(contacts.getByText('Customer')).toBeVisible()
  const deals = within(screen.getByRole('region', { name: 'Deals' }))
  expect(deals.getByRole('link', { name: 'Renewal' })).toHaveAttribute('href', '/deals/7')
  for (const text of ['$12,500', 'Proposal', 'Late', 'Jan 1, 2099']) expect(deals.getByText(text)).toBeVisible()
  expect(screen.getByText('Notes').nextElementSibling).toHaveTextContent('None')
  expect(await screen.findByText('Nothing yet. Log activities on its contacts and deals.')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Log activity' })).not.toBeInTheDocument()
})

test.each(['contact', 'deal'])('a %s added from the page belongs to the organization', async (noun) => {
  const sent = fakeApi({
    ...record,
    [`POST /${noun}s`]: (body) => ({ status: 201, body: { id: 9, ...body } }),
  })
  open('/organizations/1')
  await user.click(await screen.findByRole('button', { name: `Add ${noun}` }))
  const form = within(screen.getByRole('dialog'))
  await user.type(form.getByLabelText(/Name/), 'Sam')
  if (noun === 'deal') await user.type(form.getByLabelText(/Value/), '500')
  await user.click(form.getByRole('button', { name: `Add ${noun}` }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  const saved = sent.find(({ request }) => request === `POST /${noun}s`)
  expect(saved!.body).toMatchObject({ name: 'Sam', organization_id: 1 })
})

test('editing on the page updates it', async () => {
  let saved = acme
  fakeApi({
    ...record,
    'GET /organizations/1': () => ({ body: saved }),
    'GET /industries': () => ({ body: [] }),
    'PATCH /organizations/1': (body) => ({ body: (saved = { ...saved, ...body }) }),
  })
  open('/organizations/1')
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.type(screen.getByLabelText(/Name/), ' Ltd')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { name: 'Acme Ltd', level: 1 })).toBeVisible()
})

test('deleting on the page goes back to the table', async () => {
  const sent = fakeApi({
    ...record,
    'GET /organizations': () => ({ body: pageOf([]) }),
    'GET /organizations/1/delete-impact': () => ({ body: { contacts: 0, deals: 0, activities: 0 } }),
    'DELETE /organizations/1': () => ({ status: 204 }),
  })
  const router = open('/organizations/1')
  await user.click(await screen.findByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('dialog'))
  await dialog.findByText('It has no contacts or deals.')
  await user.click(dialog.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/organizations'))
  expect(sent.map(({ request }) => request)).toContain('DELETE /organizations/1')
})
