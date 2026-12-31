import { zodResolver } from '@hookform/resolvers/zod'
import { useRef } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { FormDialog } from '@/components/dialog'
import { Field, Select, TextInput } from '@/components/fields'
import { Picker, type Picked } from '@/components/picker'
import { searchContacts } from '@/features/contacts/api'
import { searchOrganizations } from '@/features/organizations/api'
import { formatCount, isoDayFromToday } from '@/lib/format'
import { showServerErrors } from '@/lib/form-errors'
import { useSave } from '@/lib/queries'
import { saveDeal, type Deal } from './api'
import { isOpen, STAGES, USUAL_PROBABILITY, type Stage } from './stages'

const MAX_VALUE = 100_000_000
const DAYS_TO_CLOSE = 30

const toNumber = (text: string) => Number(text.replaceAll(',', ''))

/** Checks a typed whole number. "$12,500" is fine for money, but "12,50" isn't, as it may mean cents. */
const wholeNumber = (missing: string, wrong: string, high: number) =>
  z
    .string()
    .transform((text) => text.replace(/[$%\s]/g, ''))
    .pipe(
      z
        .string()
        .min(1, missing)
        .refine((text) => text === '' || (/^(\d+|\d{1,3}(,\d{3})+)$/.test(text) && toNumber(text) <= high), wrong)
        .transform(toNumber),
    )

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(200, 'Use 200 characters or fewer'),
  organization_id: z
    .custom<Picked | null>()
    .refine((picked) => picked != null, 'Choose an organization')
    .transform((picked) => picked!.id),
  main_contact_id: z.custom<Picked | null>().transform((picked) => picked?.id ?? null),
  stage: z.enum(STAGES),
  value: wholeNumber('Enter a value', `Enter whole dollars, from 0 to ${formatCount(MAX_VALUE)}`, MAX_VALUE),
  probability: wholeNumber('Enter a probability', 'Enter a whole percent, from 0 to 100', 100),
  close_date: z.string().min(1, 'Enter a date'),
})

type DealFormProps = {
  /** The deal to edit. Without one, the form adds a new deal. */
  deal?: Deal
  /** What a new deal starts with */
  start?: { organization?: Picked; stage?: Stage }
  onClose: () => void
}

function newDeal(start: DealFormProps['start']): z.input<typeof schema> {
  const stage = start?.stage ?? 'New'
  return {
    name: '',
    organization_id: start?.organization ?? null,
    main_contact_id: null,
    stage,
    value: '',
    probability: String(USUAL_PROBABILITY[stage]),
    close_date: isoDayFromToday(isOpen(stage) ? DAYS_TO_CLOSE : 0),
  }
}

const valuesOf = (deal: Deal): z.input<typeof schema> => ({
  name: deal.name,
  organization_id: { id: deal.organization_id, name: deal.organization_name },
  main_contact_id: deal.main_contact_id ? { id: deal.main_contact_id, name: deal.main_contact_name! } : null,
  stage: deal.stage,
  value: formatCount(deal.value),
  probability: String(deal.probability),
  close_date: deal.close_date,
})

export function DealForm({ deal, start, onClose }: DealFormProps) {
  const startValues = deal ? valuesOf(deal) : newDeal(start)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    getValues,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: startValues,
  })
  const saving = useSave({
    save: (values: z.output<typeof schema>) => saveDeal(deal?.id, values),
    message: ({ name }) => (deal ? `${name} was saved` : `${name} was added`),
    onSaved: onClose,
    showsErrors: true,
  })

  // The date to go back to if someone tries Won or Lost and then changes their mind
  const openDate = useRef(deal ? deal.close_date : isoDayFromToday(DAYS_TO_CLOSE))

  function changeStage(stage: Stage) {
    const before = getValues('stage')
    if (stage === before) return
    setValue('stage', stage)
    const unchanged = deal?.stage === stage
    setValue('probability', String(unchanged ? deal.probability : USUAL_PROBABILITY[stage]), { shouldValidate: true })
    if (unchanged) {
      setValue('close_date', deal.close_date, { shouldValidate: true })
    } else if (!isOpen(stage)) {
      if (isOpen(before)) openDate.current = getValues('close_date')
      setValue('close_date', isoDayFromToday(), { shouldValidate: true })
    } else if (!isOpen(before)) {
      setValue('close_date', openDate.current, { shouldValidate: true })
    }
  }

  const [organization, stage] = useWatch({ control, name: ['organization_id', 'stage'] })

  return (
    <FormDialog
      wide
      title={deal ? 'Edit deal' : 'Add deal'}
      submitLabel={deal ? 'Save' : 'Add deal'}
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
        <Field label="Organization" required error={errors.organization_id}>
          {(field) => (
            <Controller
              control={control}
              name="organization_id"
              render={({ field: { value, onChange } }) => (
                <Picker
                  {...field}
                  placeholder="Choose an organization"
                  queryKey={['organizations']}
                  search={searchOrganizations}
                  value={value}
                  onChange={(picked) => {
                    onChange(picked)
                    if (errors.organization_id) setValue('organization_id', picked, { shouldValidate: true })
                  }}
                />
              )}
            />
          )}
        </Field>
        <Field label="Main contact" error={errors.main_contact_id}>
          {(field) => (
            <Controller
              control={control}
              name="main_contact_id"
              render={({ field: { value, onChange } }) => (
                <Picker
                  {...field}
                  clearable
                  placeholder="None"
                  queryKey={['contacts', organization?.id]}
                  search={(text) => searchContacts(text, organization?.id)}
                  value={value}
                  onChange={onChange}
                />
              )}
            />
          )}
        </Field>
        <Field label="Stage" required error={errors.stage}>
          {(field) => <Select {...field} value={stage} options={STAGES} onChange={changeStage} />}
        </Field>
        <Field label="Value in US dollars" required error={errors.value}>
          {(field) => (
            <TextInput className="num" inputMode="numeric" placeholder="$0" {...field} {...register('value')} />
          )}
        </Field>
        <Field label="Probability of close, %" required error={errors.probability}>
          {(field) => <TextInput className="num" inputMode="numeric" {...field} {...register('probability')} />}
        </Field>
        <Field label="Close date" required error={errors.close_date}>
          {(field) => <TextInput type="date" max="9999-12-31" className="num" {...field} {...register('close_date')} />}
        </Field>
      </div>
    </FormDialog>
  )
}
