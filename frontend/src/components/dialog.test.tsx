import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { show } from '@/test-utils'
import { DeleteDialog } from './delete-dialog'
import { FormDialog } from './dialog'
import { TextInput } from './fields'

test('a delete starts on Cancel, so that Enter never deletes by accident', async () => {
  const remove = vi.fn()
  const onClose = vi.fn()
  show(
    <DeleteDialog name="Acme" queryKey={['acme']} consequence={async () => 'Gone'} remove={remove} onClose={onClose} />,
  )
  expect(await screen.findByText('Gone')).toBeVisible()
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  await userEvent.keyboard('{Enter}')
  expect(onClose).toHaveBeenCalledOnce()
  expect(remove).not.toHaveBeenCalled()
})

test('a form starts on its first field', () => {
  show(
    <FormDialog title="Add" submitLabel="Add" saving={false} onSubmit={() => {}} onClose={() => {}}>
      <TextInput aria-label="First" />
      <TextInput aria-label="Second" />
    </FormDialog>,
  )
  expect(screen.getByRole('textbox', { name: 'First' })).toHaveFocus()
})
