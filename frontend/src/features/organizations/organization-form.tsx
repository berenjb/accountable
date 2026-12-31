import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormDialog } from '@/components/dialog'
import { Field, TextArea, TextInput } from '@/components/fields'
import { showServerErrors } from '@/lib/form-errors'
import { useSave } from '@/lib/queries'
import { listIndustries, saveOrganization, type Organization } from './api'

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  website: z.string(),
  industry: z.string(),
  notes: z.string(),
})

type OrganizationFormProps = {
  /** The organization to edit. Without one, the form adds a new organization. */
  organization?: Pick<Organization, 'id' | 'name' | 'website' | 'industry' | 'notes'>
  onClose: () => void
}

export function OrganizationForm({ organization, onClose }: OrganizationFormProps) {
  const industries = useQuery(listIndustries)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization?.name ?? '',
      website: organization?.website ?? '',
      industry: organization?.industry ?? '',
      notes: organization?.notes ?? '',
    },
  })
  const saving = useSave({
    save: (values: z.output<typeof schema>) => saveOrganization(organization?.id, values),
    message: ({ name }) => (organization ? `${name} was saved` : `${name} was added`),
    onSaved: onClose,
    showsErrors: true,
  })

  return (
    <FormDialog
      title={organization ? 'Edit organization' : 'Add organization'}
      submitLabel={organization ? 'Save' : 'Add organization'}
      saving={saving.isPending}
      error={errors.root?.message}
      onClose={onClose}
      onSubmit={handleSubmit((values) =>
        saving.mutate(values, { onError: (error) => showServerErrors(error, setError, Object.keys(schema.shape)) }),
      )}
    >
      <Field label="Name" required error={errors.name}>
        {(control) => <TextInput {...control} {...register('name')} />}
      </Field>
      <Field label="Website" error={errors.website}>
        {(control) => <TextInput placeholder="example.com" {...control} {...register('website')} />}
      </Field>
      <Field label="Industry" error={errors.industry}>
        {(control) => (
          <>
            <TextInput list={`${control.id}-options`} {...control} {...register('industry')} />
            <datalist id={`${control.id}-options`}>
              {industries.data?.map((industry) => (
                <option key={industry} value={industry} />
              ))}
            </datalist>
          </>
        )}
      </Field>
      <Field label="Notes" error={errors.notes}>
        {(control) => <TextArea {...control} {...register('notes')} />}
      </Field>
    </FormDialog>
  )
}
