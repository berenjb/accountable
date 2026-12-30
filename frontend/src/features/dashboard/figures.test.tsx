import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { fakeApi, show } from '@/test-utils'
import { axisSteps } from './charts'
import { greeting } from './dashboard-page'
import { changeFrom } from './figures'
import { FollowUpList } from './follow-up-list'

test('the change from last month', () => {
  const month = (value: number) => ({ month: '2026-02-01', value, count: 1 })
  expect(changeFrom(month(100_000), month(148_000))).toBe('$48K more than February')
  expect(changeFrom(month(148_000), month(100_000))).toBe('$48K less than February')
  expect(changeFrom(month(5), month(5))).toBe('Same as February')
})

test.each([[0, [0, 1, 2]], [1, [0, 1]], [6, [0, 2, 4, 6]], [7, [0, 5, 10]], [274_000, [0, 100_000, 200_000, 300_000]]])(
  'the axis for a highest value of %d',
  (highest, steps) => expect(axisSteps(highest)).toEqual(steps),
)

test('greets by the time of day', () => {
  expect([0, 11, 12, 17, 18].map((hour) => greeting(hour).split('.')[0])).toEqual([
    'Good morning', 'Good morning', 'Good afternoon', 'Good afternoon', 'Good evening',
  ])
})

const followUp = (id: number) => ({
  id, kind: 'Call' as const, description: `Task ${id}`, occurred_at: '2026-03-01T09:00:00Z', follow_up_date: '2026-03-09',
  done: false, contact_id: 1, contact_name: 'Dana', deal_id: null, deal_name: null,
})

test('no follow-ups', () => {
  show(<FollowUpList followUps={{ overdue: [], today: [], next: [] }} />)
  expect(screen.getByText(/No follow-ups due this week/)).toBeVisible()
})

test('marking one done, and showing the rest of a long list', async () => {
  const user = userEvent.setup()
  const sent = fakeApi({ 'PATCH /activities/1': () => ({ body: { ...followUp(1), done: true } }) })
  show(<FollowUpList followUps={{ overdue: Array.from({ length: 12 }, (_, index) => followUp(index + 1)), today: [], next: [] }} />)
  expect(screen.getByText('Nothing due today.')).toBeVisible()
  expect(screen.getAllByRole('checkbox')).toHaveLength(8)
  await user.click(screen.getByRole('button', { name: 'Show 4 more' }))
  expect(screen.getAllByRole('checkbox')).toHaveLength(12)
  await user.click(screen.getByRole('checkbox', { name: 'Mark done: Task 1' }))
  await waitFor(() => expect(sent[0].body).toEqual({ done: true }))
})
