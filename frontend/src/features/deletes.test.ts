import { expect, test } from 'vitest'
import { describeImpact as contact } from './contacts/delete-contact'
import { describeImpact as deal } from './deals/delete-deal'
import { describeImpact as organization } from './organizations/delete-organization'

test('deleting an organization', () => {
  expect(organization({ deals: 3, activities: 14, contacts: 5 })).toBe(
    'This also deletes its 3 deals and their 14 activities. Its 5 contacts are kept, with no organization.',
  )
  expect(organization({ deals: 1, activities: 1, contacts: 1 })).toBe(
    'This also deletes its 1 deal and its 1 activity. Its 1 contact is kept, with no organization.',
  )
  expect(organization({ deals: 2, activities: 0, contacts: 0 })).toBe('This also deletes its 2 deals.')
  expect(organization({ deals: 0, activities: 0, contacts: 0 })).toBe('It has no contacts or deals.')
})

test('deleting a contact', () => {
  expect(contact({ activities: 4, deals: 2 })).toBe(
    "This also deletes the 4 activities logged on them. The 2 deals they're the main contact on are kept, with no main contact.",
  )
  expect(contact({ activities: 0, deals: 1 })).toBe(
    "The 1 deal they're the main contact on is kept, with no main contact.",
  )
  expect(contact({ activities: 0, deals: 0 })).toBe('They have no activities or deals.')
})

test('deleting a deal', () => {
  expect(deal({ activities: 14 })).toBe('This also deletes its 14 activities.')
  expect(deal({ activities: 0 })).toBe('It has no activities.')
})
