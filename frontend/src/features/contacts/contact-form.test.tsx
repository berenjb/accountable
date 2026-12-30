import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { fakeApi, show } from '@/test-utils'
import { ContactForm } from './contact-form'

const user = userEvent.setup({ pointerEventsCheck: 0 })

test('checks the name and email', async () => {
  show(<ContactForm onClose={() => {}} />)
  await user.type(screen.getByLabelText(/Email/), 'dana@')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  expect(await screen.findByText('Enter a name')).toBeVisible()
  expect(screen.getByText('Enter an email address like name@example.com')).toBeVisible()
})

test('starts with the status and organization it was opened with', async () => {
  const sent = fakeApi({ 'POST /contacts': (body) => ({ status: 201, body: { id: 1, ...body } }) })
  const onClose = vi.fn()
  show(<ContactForm start={{ status: 'Customer', organization: { id: 3, name: 'Acme' } }} onClose={onClose} />)
  await user.type(screen.getByLabelText(/Name/), 'Dana')
  await user.click(screen.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent[0].body).toMatchObject({ name: 'Dana', status: 'Customer', organization_id: 3 })
})
