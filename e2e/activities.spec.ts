import { add, days, expect, longDate, resetData, test } from './helpers'

let dana: { id: number }, deal: { id: number }

test.beforeEach(async ({ request }) => {
  resetData()
  const acme = await add(request, 'organizations', { name: 'Acme' })
  dana = await add(request, 'contacts', { name: 'Dana Zed', organization_id: acme.id })
  deal = await add(request, 'deals', { name: 'Acme renewal', organization_id: acme.id, main_contact_id: dana.id, value: 2000 })
})

test('log, edit in place and delete, on the deal and for its main contact', async ({ page }) => {
  const entries = page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Call', exact: true }).click()
  await page.getByLabel('Description').fill('They want a demo')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await expect(page.getByText('Call was logged')).toBeVisible()
  await expect(entries).toHaveText([/Call on Acme renewal.*They want a demo/])
  await expect(page.getByLabel('Description')).toHaveValue('')

  // An older one goes below it
  await page.getByLabel('Description').fill('First contact')
  await page.getByLabel('When it happened').fill(`${days(-9)}T10:30`)
  await page.getByRole('button', { name: 'Log activity' }).click()
  await expect(entries).toHaveText([/They want a demo/, new RegExp(`${longDate(days(-9))}, 10:30 AM.*First contact`)])

  await page.goto(`/contacts/${dana.id}`)
  await expect(entries).toHaveCount(2)
  await entries.first().hover()
  await entries.first().getByRole('button', { name: 'Edit activity' }).click()
  const form = page.getByRole('form', { name: 'Edit activity' })
  await form.getByLabel('Description').fill('They booked a demo')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(entries.first()).toContainText('They booked a demo')

  await entries.first().hover()
  await entries.first().getByRole('button', { name: 'Delete activity' }).click()
  await expect(page.getByRole('dialog', { name: 'Delete this call?' })).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(entries).toHaveText([/First contact/])
  await page.goto(`/deals/${deal.id}`)
  await expect(entries).toHaveText([/First contact/])
})

test('stage changes appear by themselves and can not be changed', async ({ page }) => {
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('group', { name: 'Stage' }).getByRole('button', { name: 'Proposal' }).click()
  await expect(page.getByText('Acme renewal moved to Proposal')).toBeVisible()
  const entry = page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')
  await expect(entry).toContainText('Moved from New to Proposal')
  await expect(entry.getByRole('button')).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Details' })).toContainText('50%')
  await page.goto('/')
  await expect(page.getByRole('region', { name: 'Recent activity' })).toContainText('Moved from New to Proposal')
})

test('a follow-up is on the dashboard until it is done, and comes back if it is not', async ({ page }) => {
  await page.goto(`/contacts/${dana.id}`)
  for (const [text, due] of [['Zz overdue', -1], ['Zz today', 0], ['Zz next week', 7], ['Zz later', 8]] as const) {
    await page.getByLabel('Description').fill(text)
    await page.getByLabel('Follow-up date').fill(days(due))
    await page.getByRole('button', { name: 'Log activity' }).click()
    await expect(page.getByLabel('Description')).toHaveValue('')
  }
  await page.goto('/')
  const group = (name: string) => page.getByRole('region', { name, exact: true })
  await expect(group('Overdue')).toContainText('Zz overdue')
  await expect(group('Today')).toContainText('Zz today')
  await expect(group('Next 7 days')).toContainText('Zz next week')
  await expect(page.getByRole('region', { name: 'Follow-ups' })).not.toContainText('Zz later')

  await page.getByRole('checkbox', { name: 'Mark done: Zz today' }).click()
  await expect(group('Today')).not.toContainText('Zz today')
  await group('Overdue').getByRole('link', { name: 'Dana Zed' }).click()
  const entry = page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem').filter({ hasText: 'Zz today' })
  await expect(entry.getByRole('checkbox')).toBeChecked()
  await entry.getByRole('checkbox').click()
  await expect(page.getByText('Marked not done')).toBeVisible()
  await page.goto('/')
  await expect(group('Today')).toContainText('Zz today')
})
