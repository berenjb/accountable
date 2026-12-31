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

export function LateMark({ small }: { small?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-chip bg-raspberry-deep font-semibold whitespace-nowrap text-on-deep ${small ? 'pr-1.25 pl-1 text-mark' : 'py-px pr-1.75 pl-1.25 text-label'}`}
    >
      <CircleAlert aria-hidden className="size-3.25" />
      Late
    </span>
  )
}
