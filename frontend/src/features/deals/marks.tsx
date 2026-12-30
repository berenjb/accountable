import { CircleAlert } from 'lucide-react'
import { Chip } from '@/components/chip'
import { STAGE_LOOKS, type Stage } from './stages'

/** The stage's color always comes with its name. */
export function StageChip({ stage }: { stage: Stage }) {
  return (
    <Chip tint={STAGE_LOOKS[stage].tint}>
      <span aria-hidden className={`size-2 rounded-full ${STAGE_LOOKS[stage].fill}`} />
      {stage}
    </Chip>
  )
}

export function LateMark() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-chip bg-raspberry-deep py-px pr-1.5 pl-1 text-label font-semibold whitespace-nowrap text-panel">
      <CircleAlert aria-hidden className="size-3" />
      Late
    </span>
  )
}
