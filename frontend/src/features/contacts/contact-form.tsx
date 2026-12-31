import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormDialog } from '@/components/dialog'
import { Field, Select, TextInput } from '@/components/fields'
import { Picker, type Picked } from '@/components/picker'
import { searchOrganizations } from '@/features/organizations/api'
import { showServerErrors } from '@/lib/form-errors'
import { useSave } from '@/lib/queries'
import { CONTACT_STATUSES, saveContact, type ContactRow, type ContactStatus } from './api'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  job_title: z.string(),
  organization_id: z.custom<Picked | null>().transform((picked) => picked?.id ?? null),
  email: z
    .string()
    .trim()
    .regex(/^([^@\s]+@[^@\s.]+(\.[^@\s.]+)+)?$/, 'Enter an email address like name@example.com'),
  phone: z.string(),
  status: z.enum(CONTACT_STATUSES),
})

type ContactFormProps = {
  /** The contact to edit. Without one, the form adds a new contact. */
  contact?: ContactRow
  /** What a new contact starts with */
  start?: { organization?: Picked; status?: ContactStatus }
  onClose: () => void
}

const newContact = (start: ContactFormProps['start']): z.input<typeof schema> => ({
  name: '',
  job_title: '',
  organization_id: start?.organization ?? null,
  email: '',
  phone: '',
  status: start?.status ?? 'Lead',
})

const valuesOf = (contact: ContactRow): z.input<typeof schema> => ({
  name: contact.name,
  job_title: contact.job_title ?? '',
  organization_id: contact.organization_id ? { id: contact.organization_id, name: contact.organization_name! } : null,
  email: contact.email ?? '',
  phone: contact.phone ?? '',
  status: contact.status,
})

export function ContactForm({ contact, start, onClose }: ContactFormProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: contact ? valuesOf(contact) : newContact(start),
  })
  const saving = useSave({
    save: (values: z.output<typeof schema>) => saveContact(contact?.id, values),
    message: ({ name }) => (contact ? `${name} was saved` : `${name} was added`),
    onSaved: onClose,
    showsErrors: true,
  })

  return (
    <FormDialog
      wide
      title={contact ? 'Edit contact' : 'Add contact'}
      submitLabel={contact ? 'Save' : 'Add contact'}
      saving={saving.isPending}
      error={errors.root?.message}
      onClose={onClose}
      onSubmit={handleSubmit((values) =>
        saving.mutate(values, { onError: (error) => showServerErrors(error, setError, Object.keys(schema.shape)) }),
      )}
    >
      <div className="grid grid-cols-2 gap-4">
        <Field label="Name" required error={errors.name} className="col-span-2">
          {(field) => <TextInput {...field} {...register('name')} />}
        </Field>
        <Field label="Job title" error={errors.job_title}>
          {(field) => <TextInput {...field} {...register('job_title')} />}
        </Field>
        <Field label="Organization" error={errors.organization_id}>
          {(field) => (
            <Controller
              control={control}
              name="organization_id"
              render={({ field: { value, onChange } }) => (
                <Picker
                  {...field}
                  clearable
                  placeholder="None"
                  queryKey={['organizations']}
                  search={searchOrganizations}
                  value={value}
                  onChange={onChange}
                />
              )}
            />
          )}
        </Field>
        <Field label="Email" error={errors.email}>
          {(field) => <TextInput type="email" {...field} {...register('email')} />}
        </Field>
        <Field label="Phone" error={errors.phone}>
          {(field) => <TextInput type="tel" {...field} {...register('phone')} />}
        </Field>
        <Field label="Status" error={errors.status}>
          {(field) => (
            <Controller
              control={control}
              name="status"
              render={({ field: { value, onChange } }) => (
                <Select {...field} value={value} options={CONTACT_STATUSES} onChange={onChange} />
              )}
            />
          )}
        </Field>
      </div>
    </FormDialog>
  )
}
