import { Chip } from '@/components/chip'
import type { ContactStatus } from './api'

const TINTS: Record<ContactStatus, string> = {
  Lead: 'bg-cerulean-tint',
  Qualified: 'bg-marigold-tint',
  Customer: 'bg-green-tint',
}

export const StatusChip = ({ status }: { status: ContactStatus }) => <Chip tint={TINTS[status]}>{status}</Chip>
