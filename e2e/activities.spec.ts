import { add, days, expect, longDate, resetData, test } from './helpers'

let dana: { id: number }, deal: { id: number }

test.beforeEach(async ({ request }) => {
  resetData()
  const acme = await add(request, 'organizations', { name: 'Acme' })
  dana = await add(request, 'contacts', { name: 'Dana Zed', organization_id: acme.id })
  deal = await add(request, 'deals', {
    name: 'Acme renewal',
    organization_id: acme.id,
    main_contact_id: dana.id,
    value: 2000,
  })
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
  for (const [text, due] of [
    ['Zz overdue', -1],
    ['Zz today', 0],
    ['Zz next week', 7],
    ['Zz later', 8],
  ] as const) {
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
  const entry = page
    .getByRole('list', { name: 'Timeline entries' })
    .getByRole('listitem')
    .filter({ hasText: 'Zz today' })
  await expect(entry.getByRole('checkbox')).toBeChecked()
  await entry.getByRole('checkbox').click()
  await expect(page.getByText('Marked not done')).toBeVisible()
  await page.goto('/')
  await expect(group('Today')).toContainText('Zz today')
})

test('the time can be typed key by key, when logging and when editing', async ({ page }) => {
  await page.goto(`/deals/${deal.id}`)
  // The order of day and month depends on the computer, so a plain field says what these keys should give
  const type = async (field: import('@playwright/test').Locator) => {
    await field.focus()
    for (const key of '01052025') await page.keyboard.press(key)
    return field.inputValue()
  }
  const field = page.getByLabel('When it happened')
  const now = await field.inputValue()
  await page.evaluate((value) => {
    const plain = document.createElement('input')
    Object.assign(plain, { type: 'datetime-local', id: 'plain', max: '9999-12-31T23:59', value })
    document.querySelector('main')!.append(plain)
  }, now)
  const expected = await type(page.locator('#plain'))
  expect(expected).toMatch(/^2025-0[15]-0[15]T/)
  await page.locator('#plain').evaluate((plain) => plain.remove())

  expect(await type(field)).toBe(expected)
  await page.getByLabel('Description').fill('Typed by hand')
  await page.getByRole('button', { name: 'Log activity' }).click()
  const entry = page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')
  await expect(entry).toContainText(longDate(expected.slice(0, 10)))
  // Then the box is ready for the next one, at the time it is now
  await expect(page.getByLabel('Description')).toHaveValue('')
  expect((await field.inputValue()).slice(0, 10)).toBe(days(0))

  await field.fill(`${days(-3)}T10:30`)
  await page.getByLabel('Description').fill('To be edited')
  await page.getByRole('button', { name: 'Log activity' }).click()
  await expect(entry).toHaveCount(2)
  await entry.first().hover()
  await entry.first().getByRole('button', { name: 'Edit activity' }).click()
  const form = page.getByRole('form', { name: 'Edit activity' })
  expect((await type(form.getByLabel('When it happened'))).slice(0, 10)).toBe(expected.slice(0, 10))
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(entry.filter({ hasText: 'To be edited' })).toContainText(`${longDate(expected.slice(0, 10))}, 10:30 AM`)
})

test('a half-typed follow-up date is pointed out, and never saved as none', async ({ page, request }) => {
  await add(request, 'activities', {
    deal_id: deal.id,
    kind: 'Call',
    description: 'Call back',
    follow_up_date: days(2),
  })
  await page.goto(`/deals/${deal.id}`)
  const entry = page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')
  const box = page.getByRole('form', { name: 'Log an activity' })
  await box.getByLabel('Description').fill('Half a date')
  await box.getByLabel('Follow-up date').focus()
  await page.keyboard.press('1')
  await page.keyboard.press('2')
  await box.getByRole('button', { name: 'Log activity' }).click()
  await expect(box.getByText('Enter a date')).toBeVisible()
  await expect(entry).toHaveCount(1)
  await box.getByLabel('Follow-up date').fill(days(3))
  await box.getByRole('button', { name: 'Log activity' }).click()
  await expect(entry.filter({ hasText: 'Half a date' })).toContainText(longDate(days(3)))

  const old = entry.filter({ hasText: 'Call back' })
  await old.hover()
  await old.getByRole('button', { name: 'Edit activity' }).click()
  const form = page.getByRole('form', { name: 'Edit activity' })
  await form.getByLabel('Follow-up date').focus()
  await page.keyboard.press('Backspace')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(form.getByText('Enter a date')).toBeVisible()
  await form.getByRole('button', { name: 'Cancel' }).click()
  await expect(old).toContainText(longDate(days(2)))

  // Emptying the whole field still takes the follow-up away
  await old.hover()
  await old.getByRole('button', { name: 'Edit activity' }).click()
  await form.getByLabel('Follow-up date').fill('')
  await form.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Call was saved')).toBeVisible()
  await expect(old.getByRole('checkbox')).toHaveCount(0)
})
