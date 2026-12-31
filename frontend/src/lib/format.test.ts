import { expect, test } from 'vitest'
import {
  formatAgo,
  formatDay,
  formatMoment,
  formatMoney,
  formatMoneyShort,
  isoDayFromToday,
  plural,
  toLocalInput,
} from './format'

test.each([
  [0, '$0'],
  [950, '$950'],
  [12500, '$12,500'],
  [1234567.5, '$1,234,568'],
  [100_000_000, '$100,000,000'],
])('money in full: %d', (dollars, text) => expect(formatMoney(dollars)).toBe(text))

test.each([
  [0, '$0'],
  [999, '$999'],
  [999.6, '$1K'],
  [1_000, '$1K'],
  [84_499, '$84K'],
  [84_500, '$85K'],
  [999_499, '$999K'],
  [999_500, '$1.0M'],
  [999_999, '$1.0M'],
  [1_240_000, '$1.2M'],
  [38_900_000, '$38.9M'],
])('money in short: %d', (dollars, text) => expect(formatMoneyShort(dollars)).toBe(text))

test('dates with no time stay on their day', () => {
  expect(formatDay('2026-03-12')).toBe('Mar 12, 2026')
  expect(formatDay('2026-01-01')).toBe('Jan 1, 2026')
  expect(formatDay('2026-12-31')).toBe('Dec 31, 2026')
})

test('moments are shown in local time', () => {
  expect(formatMoment(new Date(2026, 2, 12, 15, 5).toISOString())).toBe('Mar 12, 2026, 3:05 PM')
  expect(toLocalInput(new Date(2026, 2, 2, 9, 5))).toBe('2026-03-02T09:05')
})

test.each([
  [0, 'Just now'],
  [59, 'Just now'],
  [60, '1 minute ago'],
  [59 * 60, '59 minutes ago'],
  [3600, '1 hour ago'],
  [2 * 3600 + 100, '2 hours ago'],
  [24 * 3600, '1 day ago'],
  [29 * 86400, '29 days ago'],
  [31 * 86400, 'Feb 9, 2026'],
  [-3600, 'Mar 12, 2026, 1:00 PM'],
])('%d seconds ago', (seconds, text) => {
  const now = new Date(2026, 2, 12, 12)
  expect(formatAgo(new Date(now.getTime() - seconds * 1000).toISOString(), now)).toBe(text)
})

test('plurals', () => {
  expect([plural(1, 'deal'), plural(0, 'deal'), plural(1200, 'deal')]).toEqual(['1 deal', '0 deals', '1,200 deals'])
  expect([plural(1, 'activity'), plural(4, 'activity')]).toEqual(['1 activity', '4 activities'])
})

test('days from today', () => {
  expect(
    new Date(`${isoDayFromToday(30)}T12:00`).getTime() - new Date(`${isoDayFromToday()}T12:00`).getTime(),
  ).toBeCloseTo(30 * 86_400_000, -7)
})
