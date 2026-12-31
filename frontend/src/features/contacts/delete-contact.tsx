import { DeleteDialog } from '@/components/delete-dialog'
import { plural } from '@/lib/format'
import { contactKey, deleteContact, getContactImpact } from './api'

type Impact = Awaited<ReturnType<typeof getContactImpact>>

export function describeImpact({ activities, deals }: Impact): string {
  const sentences = []
  if (activities > 0) sentences.push(`This also deletes the ${plural(activities, 'activity')} logged on them.`)
  if (deals > 0) {
    sentences.push(
      `The ${plural(deals, 'deal')} they're the main contact on ${deals === 1 ? 'is' : 'are'} kept, with no main contact.`,
    )
  }
  return sentences.join(' ') || 'They have no activities or deals.'
}

export function DeleteContact({
  contact,
  ...props
}: {
  contact: { id: number; name: string }
  onClose: () => void
  onDeleted?: () => void
}) {
  return (
    <DeleteDialog
      name={contact.name}
      queryKey={contactKey(contact.id)}
      consequence={async () => describeImpact(await getContactImpact(contact.id))}
      remove={() => deleteContact(contact.id)}
      {...props}
    />
  )
}
