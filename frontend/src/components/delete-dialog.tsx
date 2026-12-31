import { useQuery, type QueryKey } from '@tanstack/react-query'
import { useRef } from 'react'
import { useSave } from '@/lib/queries'
import { Button } from './button'
import { Dialog } from './dialog'
import { ErrorState, Placeholder } from './states'

type DeleteDialogProps = {
  /** What is being deleted, such as "Northwind Logistics" */
  name: string
  /** Where the record's data is cached, so that it isn't fetched again once it's gone */
  queryKey: QueryKey
  /** Says what happens to the linked records, with counts */
  consequence: () => Promise<string>
  remove: () => Promise<void>
  /** What to say afterwards, if not that the name was deleted */
  message?: string
  onClose: () => void
  onDeleted?: () => void
}

/** Every delete asks first. */
export function DeleteDialog({ name, queryKey, consequence, remove, message, onClose, onDeleted }: DeleteDialogProps) {
  const cancel = useRef<HTMLButtonElement>(null)
  const text = useQuery({ queryKey: [...queryKey, 'delete-impact'], queryFn: consequence, gcTime: 0 })
  const deleting = useSave({
    save: remove,
    message: message ?? `${name} was deleted`,
    gone: queryKey,
    onSaved: () => {
      onClose()
      onDeleted?.()
    },
  })
  return (
    <Dialog
      title={`Delete ${name}?`}
      onClose={onClose}
      initialFocus={() => cancel.current}
      description={
        <div className="min-h-11 text-muted">
          {text.isPending && <Placeholder className="h-5 w-4/5" />}
          {text.data}
          {text.isError && <ErrorState error={text.error} onRetry={() => text.refetch()} />}
        </div>
      }
    >
      <div className="mt-4 flex justify-end gap-2">
        <Button ref={cancel} onClick={onClose}>
          Cancel
        </Button>
        <Button look="danger" disabled={deleting.isPending || !text.data} onClick={() => deleting.mutate(undefined)}>
          Delete
        </Button>
      </div>
    </Dialog>
  )
}
