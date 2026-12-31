export const STAGES = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'] as const
export type Stage = (typeof STAGES)[number]

export const USUAL_PROBABILITY: Record<Stage, number> = {
  New: 10,
  Qualified: 25,
  Proposal: 50,
  Negotiation: 75,
  Won: 100,
  Lost: 0,
}

export const isOpen = (stage: Stage) => stage !== 'Won' && stage !== 'Lost'

/** "on" is the text color that can be read on the fill. */
export const STAGE_LOOKS: Record<Stage, { fill: string; tint: string; on: string }> = {
  New: { fill: 'bg-marigold', tint: 'bg-marigold-tint', on: 'text-ink' },
  Qualified: { fill: 'bg-cerulean', tint: 'bg-cerulean-tint', on: 'text-panel' },
  Proposal: { fill: 'bg-coral', tint: 'bg-coral-tint', on: 'text-ink' },
  Negotiation: { fill: 'bg-raspberry-deep', tint: 'bg-raspberry-tint', on: 'text-panel' },
  Won: { fill: 'bg-green', tint: 'bg-green-tint', on: 'text-ink' },
  Lost: { fill: 'bg-grey', tint: 'bg-grey-tint', on: 'text-ink' },
}
