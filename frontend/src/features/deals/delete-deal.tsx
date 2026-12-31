import { DeleteDialog } from '@/components/delete-dialog'
import { plural } from '@/lib/format'
import { dealKey, deleteDeal, getDealImpact } from './api'

export const describeImpact = ({ activities }: { activities: number }) =>
  activities > 0 ? `This also deletes its ${plural(activities, 'activity')}.` : 'It has no activities.'

export function DeleteDeal({
  deal,
  ...props
}: {
  deal: { id: number; name: string }
  onClose: () => void
  onDeleted?: () => void
}) {
  return (
    <DeleteDialog
      name={deal.name}
      queryKey={dealKey(deal.id)}
      consequence={async () => describeImpact(await getDealImpact(deal.id))}
      remove={() => deleteDeal(deal.id)}
      {...props}
    />
  )
}
