import { DeleteDialog } from '@/components/delete-dialog'
import { plural } from '@/lib/format'
import { deleteOrganization, getOrganizationImpact, organizationKey } from './api'

type Impact = Awaited<ReturnType<typeof getOrganizationImpact>>

export function describeImpact({ contacts, deals, activities }: Impact): string {
  const sentences = []
  if (deals > 0) {
    const log = activities > 0 ? ` and ${deals === 1 ? 'its' : 'their'} ${plural(activities, 'activity')}` : ''
    sentences.push(`This also deletes its ${plural(deals, 'deal')}${log}.`)
  }
  if (contacts > 0)
    sentences.push(`Its ${plural(contacts, 'contact')} ${contacts === 1 ? 'is' : 'are'} kept, with no organization.`)
  return sentences.join(' ') || 'It has no contacts or deals.'
}

export function DeleteOrganization({
  organization,
  ...props
}: {
  organization: { id: number; name: string }
  onClose: () => void
  onDeleted?: () => void
}) {
  return (
    <DeleteDialog
      name={organization.name}
      queryKey={organizationKey(organization.id)}
      consequence={async () => describeImpact(await getOrganizationImpact(organization.id))}
      remove={() => deleteOrganization(organization.id)}
      {...props}
    />
  )
}
