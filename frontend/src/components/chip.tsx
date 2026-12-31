import type { ReactNode } from 'react'

export function Chip({ tint, children }: { tint: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-chip px-2 py-0.5 text-label font-medium whitespace-nowrap text-ink ${tint}`}
    >
      {children}
    </span>
  )
}
