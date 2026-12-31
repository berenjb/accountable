import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { fakeApi, makeDeal, NO_TIMELINE, open, pageOf } from '@/test-utils'
import type { Deal } from './api'

const user = userEvent.setup({ pointerEventsCheck: 0 })
const late = makeDeal(1, 'Proposal', {
  name: 'Renewal',
  main_contact_id: 5,
  main_contact_name: 'Dana',
  value: 12_500,
  probability: 50,
  close_date: '2026-01-05',
  late: true,
})

test('the table shows each deal with its links, figures and whether it is late', async () => {
  fakeApi({ 'GET /deals': () => ({ body: pageOf([late, makeDeal(2)]) }) })
  open('/deals')
  const first = within((await screen.findByRole('link', { name: 'Renewal' })).closest('tr')!)
  expect(first.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/1')
  expect(first.getByRole('link', { name: 'Dana' })).toHaveAttribute('href', '/contacts/5')
  for (const text of ['Proposal', 'Late', '$12,500', '50%', 'Jan 5, 2026']) expect(first.getByText(text)).toBeVisible()
  const second = within(screen.getByRole('link', { name: 'Deal 2' }).closest('tr')!)
  expect(second.queryByText('Late')).not.toBeInTheDocument()
  expect(second.getAllByRole('link')).toHaveLength(2)
})

test('an empty table offers to add the first deal', async () => {
  fakeApi({ 'GET /deals': () => ({ body: pageOf([]) }) })
  open('/deals')
  const empty = (await screen.findByText(/No deals yet/)).parentElement!
  await user.click(within(empty).getByRole('button', { name: 'Add deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('a deal can be edited and deleted from its row', async () => {
  let rows = [late]
  fakeApi({
    'GET /deals': () => ({ body: pageOf(rows) }),
    'PATCH /deals/1': (body) => {
      rows = [{ ...late, ...body }]
      return { body: rows[0] }
    },
    'GET /deals/1/delete-impact': () => ({ body: { activities: 3 } }),
    'DELETE /deals/1': () => {
      rows = []
      return { status: 204 }
    },
  })
  open('/deals')
  await user.click(await screen.findByRole('button', { name: 'Actions for Renewal' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Edit' }))
  const value = screen.getByLabelText(/Value/)
  expect(value).toHaveValue('12,500')
  await user.clear(value)
  await user.type(value, '20000')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('cell', { name: '$20,000' })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Actions for Renewal' }))
  await user.click(await screen.findByRole('menuitem', { name: 'Delete' }))
  expect(await screen.findByText('This also deletes its 3 activities.')).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  expect(await screen.findByText(/No deals yet/)).toBeVisible()
})

/** Answers for one deal's page, which keep what is changed. */
function dealApi(deal: Deal) {
  let saved = deal
  return fakeApi({
    'GET /deals': () => ({ body: pageOf([]) }),
    'GET /deals/1': () => ({ body: saved }),
    'GET /deals/1/timeline': () => ({ body: NO_TIMELINE }),
    'GET /deals/1/delete-impact': () => ({ body: { activities: 0 } }),
    'PATCH /deals/1': (body) => ({ body: (saved = { ...saved, ...body }) }),
    'DELETE /deals/1': () => ({ status: 204 }),
  })
}

test("a deal's page works out the expected revenue and links to who it is with", async () => {
  dealApi(late)
  open('/deals/1')
  expect((await screen.findByText('Expected revenue')).nextElementSibling).toHaveTextContent('$6,250')
  expect(screen.getByText('Probability of close').nextElementSibling).toHaveTextContent('50%')
  expect(screen.getByText('Late')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/1')
  expect(screen.getByRole('link', { name: 'Dana' })).toHaveAttribute('href', '/contacts/5')
})

test('one click changes the stage, and a click on the current stage sends nothing', async () => {
  const sent = dealApi(late)
  open('/deals/1')
  const stages = within(await screen.findByRole('group', { name: 'Stage' }))
  await user.click(stages.getByRole('button', { name: 'Proposal' }))
  await user.click(stages.getByRole('button', { name: 'Won' }))
  expect(await screen.findByText('Renewal moved to Won')).toBeInTheDocument()
  await waitFor(() => expect(stages.getByRole('button', { name: 'Won' })).toHaveAttribute('aria-pressed', 'true'))
  expect(stages.getByRole('button', { name: 'Proposal' })).toHaveAttribute('aria-pressed', 'false')
  const changes = sent.filter(({ request }) => request === 'PATCH /deals/1')
  expect(changes.map(({ body }) => body)).toEqual([{ stage: 'Won' }])
})

test('a deal can be edited, then deleted, from its page', async () => {
  dealApi(late)
  const router = open('/deals/1')
  await user.click(await screen.findByRole('button', { name: 'Edit' }))
  await user.type(screen.getByLabelText(/Name/), ' 2027')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('heading', { name: 'Renewal 2027', level: 1 })).toBeVisible()
  await user.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = within(screen.getByRole('dialog'))
  await dialog.findByText('It has no activities.')
  await user.click(dialog.getByRole('button', { name: 'Delete' }))
  await waitFor(() => expect(router.state.location.pathname).toBe('/deals'))
})
