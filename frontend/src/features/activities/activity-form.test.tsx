import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { show } from '@/test-utils'
import { ActivityForm } from './activity-form'
import type { Entry } from './api'

const user = userEvent.setup()
const entry: Entry & { kind: 'Call' } = {
  id: 1,
  kind: 'Call',
  description: 'Hello',
  occurred_at: '2026-03-01T09:00:30Z',
  follow_up_date: '2026-03-09',
  done: false,
  contact_id: 1,
  contact_name: 'Dana',
  deal_id: null,
  deal_name: null,
}

test('needs a description', async () => {
  const onSave = vi.fn()
  show(<ActivityForm saving={false} onSave={onSave} />)
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(await screen.findByText('Enter a description')).toBeVisible()
  expect(onSave).not.toHaveBeenCalled()
})

test('happened now unless changed, and empties once saved', async () => {
  const onSave = vi.fn((_values, { onSuccess }) => onSuccess())
  show(<ActivityForm saving={false} onSave={onSave} />)
  await user.click(screen.getByRole('button', { name: 'Email' }))
  await user.type(screen.getByLabelText(/Description/), 'Sent it')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(onSave).toHaveBeenCalled())
  expect(onSave.mock.calls[0][0]).toEqual({ kind: 'Email', description: 'Sent it', follow_up_date: null })
  expect(screen.getByLabelText(/Description/)).toHaveValue('')
})

test('editing leaves an untouched time alone', async () => {
  const onSave = vi.fn()
  show(<ActivityForm entry={entry} saving={false} onSave={onSave} />)
  await user.type(screen.getByLabelText(/Description/), ' there')
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(onSave).toHaveBeenCalled())
  expect(onSave.mock.calls[0][0]).toEqual({ kind: 'Call', description: 'Hello there', follow_up_date: '2026-03-09' })
})

test('Escape cancels an edit', async () => {
  const onCancel = vi.fn()
  show(<ActivityForm entry={entry} saving={false} onSave={() => {}} onCancel={onCancel} />)
  expect(screen.getByLabelText(/Description/)).toHaveFocus()
  await user.keyboard('{Escape}')
  expect(onCancel).toHaveBeenCalled()
})

test('the time is left as it is while it is typed, and has to be complete', async () => {
  const onSave = vi.fn()
  show(<ActivityForm saving={false} onSave={onSave} />)
  const when = screen.getByLabelText('When it happened')
  expect(when).not.toHaveValue('')
  await user.type(screen.getByLabelText(/Description/), 'Hello')
  // What the browser reports when only part of a date has been typed
  fireEvent.change(when, { target: { value: '' } })
  expect(when).toHaveValue('')
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(await screen.findByText('Enter a date and time')).toBeVisible()
  expect(onSave).not.toHaveBeenCalled()
  fireEvent.change(when, { target: { value: '2026-01-05T09:30' } })
  await user.click(screen.getByRole('button', { name: 'Log activity' }))
  await waitFor(() => expect(onSave).toHaveBeenCalled())
  expect(onSave.mock.calls[0][0].occurred_at).toBe(new Date('2026-01-05T09:30').toISOString())
})

test('a half-typed follow-up date is not taken for none', async () => {
  const onSave = vi.fn()
  show(<ActivityForm entry={entry} saving={false} onSave={onSave} />)
  const due = screen.getByLabelText('Follow-up date')
  // The browser gives a half-typed date as an empty one, and only says here that something is there
  fireEvent.change(due, { target: { value: '' } })
  const validity = vi
    .spyOn(due as HTMLInputElement, 'validity', 'get')
    .mockReturnValue({ badInput: true } as ValidityState)
  await user.click(screen.getByRole('button', { name: 'Save' }))
  expect(await screen.findByText('Enter a date')).toBeVisible()
  expect(onSave).not.toHaveBeenCalled()
  validity.mockRestore()
  await user.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(onSave).toHaveBeenCalled())
  expect(onSave.mock.calls[0][0].follow_up_date).toBeNull()
})
