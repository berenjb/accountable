import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { isoDayFromToday } from '@/lib/format'
import { fakeApi, makeDeal, show } from '@/test-utils'
import { DealForm } from './deal-form'

const user = userEvent.setup({ pointerEventsCheck: 0 })
const field = (label: RegExp) => screen.getByLabelText<HTMLInputElement>(label)
const acme = { id: 7, name: 'Acme' }

async function pickStage(stage: string) {
  await user.click(screen.getByRole('combobox', { name: /Stage/ }))
  await user.click(await screen.findByRole('option', { name: stage }))
}

test('what is missing is said under each field, and nothing is sent', async () => {
  const sent = fakeApi({})
  show(<DealForm onClose={() => {}} />)
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(await screen.findByText('Enter a name')).toBeVisible()
  expect(screen.getByText('Choose an organization', { selector: 'p' })).toBeVisible()
  expect(screen.getByText('Enter a value')).toBeVisible()
  expect(field(/Name/)).toHaveAccessibleDescription('Enter a name')
  expect(field(/Name/)).toHaveFocus()
  expect(sent).toEqual([])
})

test.each([
  ['Value', 'lots', 'Enter whole dollars, from 0 to 100,000,000'],
  ['Value', '9.99', 'Enter whole dollars, from 0 to 100,000,000'],
  ['Value', '12,50', 'Enter whole dollars, from 0 to 100,000,000'],
  ['Value', '1,2500', 'Enter whole dollars, from 0 to 100,000,000'],
  ['Value', '-5', 'Enter whole dollars, from 0 to 100,000,000'],
  ['Value', '100000001', 'Enter whole dollars, from 0 to 100,000,000'],
  ['Probability', '101', 'Enter a whole percent, from 0 to 100'],
])('%s can not be %s', async (label, text, message) => {
  show(<DealForm start={{ organization: acme }} onClose={() => {}} />)
  await user.clear(field(new RegExp(label)))
  await user.type(field(new RegExp(label)), text)
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(await screen.findByText(message)).toBeVisible()
})

test('a new deal starts as New, 30 days out, and is sent as typed', async () => {
  const sent = fakeApi({ 'POST /deals': (body) => ({ status: 201, body: { id: 1, ...body } }) })
  const onClose = vi.fn()
  show(<DealForm start={{ organization: acme }} onClose={onClose} />)
  await user.type(field(/Name/), ' Renewal ')
  await user.type(field(/Value/), '$12,500')
  await user.click(screen.getByRole('button', { name: 'Add deal' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent[0].body).toEqual({
    name: 'Renewal',
    organization_id: 7,
    main_contact_id: null,
    stage: 'New',
    value: 12500,
    probability: 10,
    close_date: isoDayFromToday(30),
  })
  expect(await screen.findByText('Renewal was added')).toBeInTheDocument()
})

test('changing the stage fills in the probability and date, which can still be changed', async () => {
  show(<DealForm start={{ organization: acme }} onClose={() => {}} />)
  await pickStage('Negotiation')
  expect(field(/Probability/)).toHaveValue('75')
  expect(field(/Close date/)).toHaveValue(isoDayFromToday(30))
  await pickStage('Won')
  expect(field(/Probability/)).toHaveValue('100')
  expect(field(/Close date/)).toHaveValue(isoDayFromToday())
  await user.clear(field(/Probability/))
  await user.type(field(/Probability/), '90')
  expect(field(/Probability/)).toHaveValue('90')
})

test('going back to the stage a deal already has brings back its own figures', async () => {
  show(<DealForm deal={makeDeal(1, 'Proposal', { probability: 42, close_date: '2030-05-05' })} onClose={() => {}} />)
  await pickStage('Lost')
  expect(field(/Probability/)).toHaveValue('0')
  await pickStage('Proposal')
  expect(field(/Probability/)).toHaveValue('42')
  expect(field(/Close date/)).toHaveValue('2030-05-05')
})

test('a deal added in the Won column starts at 100% and today', () => {
  show(<DealForm start={{ stage: 'Won' }} onClose={() => {}} />)
  expect(field(/Probability/)).toHaveValue('100')
  expect(field(/Close date/)).toHaveValue(isoDayFromToday())
})

test("the server's messages appear under the right field", async () => {
  fakeApi({
    'PATCH /deals/1': () => ({
      status: 422,
      body: { message: 'Some details need fixing', fields: { main_contact_id: 'This contact no longer exists' } },
    }),
  })
  const onClose = vi.fn()
  show(<DealForm deal={makeDeal(1)} onClose={onClose} />)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('This contact no longer exists')).toBeVisible()
  expect(screen.getByLabelText(/Main contact/)).toHaveAccessibleDescription('This contact no longer exists')
  expect(onClose).not.toHaveBeenCalled()
})

test('a save that fails altogether keeps the form open and says why', async () => {
  vi.stubGlobal('fetch', async () => Promise.reject(new TypeError('Failed to fetch')))
  show(<DealForm deal={makeDeal(1)} onClose={() => {}} />)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByRole('alert')).toHaveTextContent("Accountable isn't responding")
})

test('the picker can be searched and used from the keyboard', async () => {
  const everyone = ['Ann', 'Bob', 'Cat'].map((name, id) => ({ id, name, organization_name: 'Acme' }))
  const sent = fakeApi({
    'GET /contacts': (_body, url) => ({
      body: { items: everyone.filter(({ name }) => name.toLowerCase().includes(url.searchParams.get('search') ?? '')) },
    }),
  })
  show(<DealForm start={{ organization: acme }} onClose={() => {}} />)
  await user.click(screen.getByLabelText(/Main contact/))
  const list = await screen.findByRole('listbox')
  await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(3))
  expect(sent[0].query).toMatchObject({ organization_first: '7' })
  await user.keyboard('b')
  await waitFor(() => expect(within(list).getAllByRole('option')).toHaveLength(1))
  await user.keyboard('{Enter}')
  expect(screen.getByLabelText(/Main contact/)).toHaveTextContent('Bob')
  await user.click(screen.getByRole('button', { name: 'Clear' }))
  expect(screen.getByLabelText(/Main contact/)).toHaveTextContent('None')
})

test('the picker can be used with a click', async () => {
  fakeApi({ 'GET /contacts': () => ({ body: { items: [{ id: 1, name: 'Ann', organization_name: 'Acme' }] } }) })
  show(<DealForm start={{ organization: acme }} onClose={() => {}} />)
  await user.click(screen.getByLabelText(/Main contact/))
  await user.click(await screen.findByRole('option', { name: /Ann/ }))
  expect(screen.getByLabelText(/Main contact/)).toHaveTextContent('Ann')
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument()
})

test.each(['Escape', 'Cancel'])('%s closes without saving', async (way) => {
  const sent = fakeApi({})
  const onClose = vi.fn()
  show(<DealForm deal={makeDeal(1)} onClose={onClose} />)
  await user.type(field(/Name/), ' changed')
  if (way === 'Escape') await user.keyboard('{Escape}')
  else await user.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(onClose).toHaveBeenCalledOnce()
  expect(sent).toEqual([])
})
