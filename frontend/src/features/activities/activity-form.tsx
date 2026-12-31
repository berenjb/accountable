import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Button } from '@/components/button'
import { Field, TextArea, TextInput } from '@/components/fields'
import { showServerErrors } from '@/lib/form-errors'
import { toLocalInput } from '@/lib/format'
import { LOGGED_KINDS, type ActivityValues, type Entry, type LoggedKind } from './api'
import { KindIcon } from './entry-parts'

const schema = z.object({
  kind: z.enum(LOGGED_KINDS),
  description: z.string().trim().min(1, 'Enter a description').max(5000, 'Use 5,000 characters or fewer'),
  occurred_at: z.string().min(1, 'Enter a date and time'),
  follow_up_date: z.string(),
})

type ActivityFormProps = {
  /** The entry to edit. Without one, the form logs a new activity. */
  entry?: Entry & { kind: LoggedKind }
  saving: boolean
  onSave: (values: ActivityValues, callbacks: { onSuccess: () => void; onError: (error: Error) => void }) => void
  onCancel?: () => void
}

export function ActivityForm({ entry, saving, onSave, onCancel }: ActivityFormProps) {
  const editing = !!entry
  const form = useRef<HTMLFormElement>(null)
  const start = () => ({
    kind: entry?.kind ?? 'Note',
    description: entry?.description ?? '',
    occurred_at: toLocalInput(entry ? new Date(entry.occurred_at) : new Date()),
    follow_up_date: entry?.follow_up_date ?? '',
  })
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    formState: { errors, dirtyFields },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: start(),
  })

  // The Edit button is gone once the form opens in its place, so the focus moves on to the text
  useEffect(() => {
    if (editing) (form.current?.elements.namedItem('description') as HTMLElement).focus()
  }, [editing])

  const submit = handleSubmit(({ kind, description, occurred_at, follow_up_date }, event) => {
    // A half-typed date has the same empty value as no date. Only the field itself knows the difference.
    const due = (event?.target as HTMLFormElement).elements.namedItem('follow_up_date') as HTMLInputElement
    if (due.validity.badInput) {
      setError('follow_up_date', { message: 'Enter a date' }, { shouldFocus: true })
      return
    }
    onSave(
      {
        kind,
        description,
        follow_up_date: follow_up_date || null,
        // An untouched time is left out. That means now for a new entry. An edited one keeps its seconds,
        // which the field doesn't show, and so its place in the timeline.
        ...(dirtyFields.occurred_at ? { occurred_at: new Date(occurred_at).toISOString() } : {}),
      },
      {
        onSuccess: () => reset(start()),
        onError: (error) => showServerErrors(error, setError, Object.keys(schema.shape)),
      },
    )
  })

  return (
    // Only passes on Escape from the fields and buttons inside, so it means nothing to a screen reader
    <div role="presentation" onKeyDown={(event) => event.key === 'Escape' && onCancel?.()}>
      <form
        ref={form}
        noValidate
        onSubmit={submit}
        aria-label={editing ? 'Edit activity' : 'Log an activity'}
        className="flex flex-col gap-3"
      >
        <Controller
          control={control}
          name="kind"
          render={({ field: { value, onChange } }) => (
            <div role="group" aria-label="Type" className="flex gap-1">
              {LOGGED_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  aria-pressed={kind === value}
                  onClick={() => onChange(kind)}
                  className={`flex h-8 items-center gap-2 rounded-control px-3 ${kind === value ? 'bg-cerulean-tint font-semibold' : 'text-muted hover:bg-page'}`}
                >
                  <KindIcon kind={kind} />
                  {kind}
                </button>
              ))}
            </div>
          )}
        />
        <Field label="Description" required error={errors.description}>
          {(field) => <TextArea rows={2} {...field} {...register('description')} />}
        </Field>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="When it happened" error={errors.occurred_at}>
            {(field) => (
              // Left to the browser while someone types: setting its value between keys would lose the last one
              <TextInput
                type="datetime-local"
                max="9999-12-31T23:59"
                className="num w-56! text-small"
                {...field}
                {...register('occurred_at')}
              />
            )}
          </Field>
          <Field label="Follow-up date" error={errors.follow_up_date}>
            {(field) => (
              <TextInput
                type="date"
                max="9999-12-31"
                className="num w-40! text-small"
                {...field}
                {...register('follow_up_date')}
              />
            )}
          </Field>
          <div className="ml-auto flex gap-2">
            {onCancel && <Button onClick={onCancel}>Cancel</Button>}
            <Button type="submit" look="primary" disabled={saving}>
              {editing ? 'Save' : 'Log activity'}
            </Button>
          </div>
        </div>
        {errors.root && (
          <p role="alert" className="text-raspberry-deep">
            {errors.root.message}
          </p>
        )}
      </form>
    </div>
  )
}
