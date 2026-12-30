import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import { ApiError } from './api'

/** Puts the server's messages under their fields, and anything else at the end of the form. */
export function showServerErrors<Values extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<Values>,
  fields: readonly string[],
) {
  const messages = error instanceof ApiError ? error.fields : {}
  const known = fields.filter((field) => field in messages)
  known.forEach((field, index) => {
    setError(field as Path<Values>, { message: messages[field] }, { shouldFocus: index === 0 })
  })
  if (known.length === 0) {
    const other = Object.values(messages)[0]
    setError('root', { message: other ?? (error instanceof Error ? error.message : 'Something went wrong') })
  }
}
