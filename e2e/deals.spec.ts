import { add, choose, chooseFromRowMenu, days, expect, firstColumn, longDate, pick, resetData, test } from './helpers'

test.beforeEach(async ({ page }) => {
  resetData()
  await page.goto('/deals')
})

test('add, find, edit and delete a deal', async ({ page }) => {
  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByLabel('Close date')).toHaveValue(days(30))
  await page.getByLabel('Name').fill('Zz big one')
  await pick(page, 'Organization', 'Northwind Logistics')
  // Northwind's own people come first
  await page.getByLabel('Main contact').click()
  await expect(page.getByRole('option').first()).toContainText('Northwind Logistics')
  await page.getByRole('option').first().click()
  await page.getByLabel('Value').fill('$12,500')
  await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByText('Zz big one was added')).toBeVisible()

  await page.getByRole('searchbox').fill('zz big')
  await expect(firstColumn(page)).toHaveText(['Zz big one'])
  const row = page.getByRole('row').nth(1)
  for (const text of ['Northwind Logistics', 'New', '$12,500', '10%', longDate(days(30))])
    await expect(row).toContainText(text)

  await chooseFromRowMenu(page, 'Zz big one', 'Edit')
  await choose(page, 'Stage', 'Won')
  await expect(page.getByLabel('Probability')).toHaveValue('100')
  await expect(page.getByLabel('Close date')).toHaveValue(days(0))
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Zz big one was saved')).toBeVisible()
  await page.reload()
  for (const text of ['Won', '100%', longDate(days(0))]) await expect(row).toContainText(text)

  await chooseFromRowMenu(page, 'Zz big one', 'Delete')
  // Its stage change is an activity too
  await expect(page.getByRole('dialog')).toContainText('This also deletes its 1 activity.')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('No deals match')).toBeVisible()
})

test('late deals stand out', async ({ page, request }) => {
  const { id } = await add(request, 'organizations', { name: 'Acme' })
  for (const [name, stage, due] of [
    ['Zz yesterday', 'New', -1],
    ['Zz today', 'New', 0],
    ['Zz lost', 'Lost', -1],
  ] as const) {
    await add(request, 'deals', { name, stage, close_date: days(due), organization_id: id, value: 1 })
  }
  await page.goto('/deals?search=zz')
  await expect(firstColumn(page)).toHaveCount(3)
  await expect(page.locator('tbody tr').filter({ hasText: 'Late' })).toHaveCount(1)
  await expect(page.locator('tbody tr').filter({ hasText: 'Late' })).toContainText('Zz yesterday')
})

test('stages sort in pipeline order', async ({ page }) => {
  await page.getByRole('button', { name: 'Stage' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('New')
  await page.getByRole('button', { name: 'Stage' }).click()
  await expect(page.locator('tbody tr').first()).toContainText('Lost')
})
