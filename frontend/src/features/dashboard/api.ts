import { queryOptions } from '@tanstack/react-query'
import type { Entry } from '@/features/activities/api'
import type { Stage } from '@/features/deals/stages'
import { api } from '@/lib/api'

/** Deals won in one month. "month" is its first day. */
export type Month = { month: string; value: number; count: number }
export type FunnelStage = { stage: Stage; value: number; count: number }
export type FollowUps = { overdue: Entry[]; today: Entry[]; next: Entry[] }

export type Dashboard = {
  /** This month and the 11 before it, oldest first */
  months: Month[]
  open: { count: number; value: number; expected: number }
  funnel: FunnelStage[]
  follow_ups: FollowUps
  recent: Entry[]
}

export const getDashboard = queryOptions({ queryKey: ['dashboard'], queryFn: () => api.get<Dashboard>('/dashboard') })
