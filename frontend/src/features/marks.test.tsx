import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { isoDayFromToday } from '@/lib/format'
import { DueMark, OverdueMark, TodayMark } from './activities/entry-parts'
import { CONTACT_STATUSES } from './contacts/api'
import { StatusChip } from './contacts/status-chip'
import { LateMark, StageChip } from './deals/marks'
import { STAGES } from './deals/stages'

test.each(STAGES)('the %s stage says its name', (stage) => {
  render(<StageChip stage={stage} />)
  expect(screen.getByText(stage)).toBeVisible()
})

test.each(CONTACT_STATUSES)('the %s status says its name', (status) => {
  render(<StatusChip status={status} />)
  expect(screen.getByText(status)).toBeVisible()
})

test('warnings have a word and an icon', () => {
  const { container } = render(
    <>
      <LateMark />
      <OverdueMark />
      <TodayMark />
    </>,
  )
  for (const word of ['Late', 'Overdue', 'Today']) expect(screen.getByText(word)).toBeVisible()
  expect(container.querySelectorAll('svg')).toHaveLength(3)
})

test('a follow-up is overdue only once its day has passed', () => {
  const { container, rerender } = render(<DueMark date={isoDayFromToday(-1)} />)
  expect(screen.getByText('Overdue')).toBeVisible()
  rerender(<DueMark date={isoDayFromToday()} />)
  expect(screen.getByText('Today')).toBeVisible()
  rerender(<DueMark date={isoDayFromToday(1)} />)
  expect(container).toBeEmptyDOMElement()
})
