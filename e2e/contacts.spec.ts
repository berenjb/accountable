import { chooseFromRowMenu, expect, firstColumn, pick, resetData, test } from './helpers'

test.beforeEach(async ({ page }) => {
  resetData()
  await page.goto('/contacts')
})

test('add, find, edit and delete a contact', async ({ page }) => {
  await page.getByRole('button', { name: 'Add contact' }).click()
  await page.getByLabel('Name').fill('Zelda Quince')
  await page.getByLabel('Email').fill('zelda@quince.example')
  await pick(page, 'Organization', 'Northwind Logistics')
  await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByText('Zelda Quince was added')).toBeVisible()

  for (const text of ['ZELDA', 'quince.ex']) {
    await page.getByRole('searchbox').fill(text)
    await expect(firstColumn(page)).toHaveText(['Zelda Quince'])
  }
  await expect(page.getByRole('row').nth(1)).toContainText('Northwind Logistics')
  await expect(page.getByRole('row').nth(1)).toContainText('Lead')

  await chooseFromRowMenu(page, 'Zelda Quince', 'Edit')
  await page.getByLabel('Phone').fill('(212) 555-0147')
  await page.getByRole('button', { name: 'Clear', exact: true }).click()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Zelda Quince was saved')).toBeVisible()
  await page.reload()
  await expect(page.getByRole('row').nth(1)).toContainText('(212) 555-0147')
  await expect(page.getByRole('row').nth(1)).not.toContainText('Northwind')

  await chooseFromRowMenu(page, 'Zelda Quince', 'Delete')
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Zelda Quince was deleted')).toBeVisible()
  await expect(page.getByText('No contacts match')).toBeVisible()
})

test('the status filter shows its counts, and a contact added under it starts there', async ({ page }) => {
  const filter = page.getByRole('group', { name: 'Filter by status' })
  const count = async (name: string) =>
    Number(((await filter.getByRole('button', { name }).textContent()) ?? '').replace(/\D/g, ''))
  await expect(filter.getByRole('button', { name: 'All' })).toContainText('120')
  const leads = await count('Lead')
  expect((await count('Lead')) + (await count('Qualified')) + (await count('Customer'))).toBe(120)

  await filter.getByRole('button', { name: 'Customer' }).click()
  await expect(page).toHaveURL('/contacts?filter=customer')
  const customers = await count('Customer')
  await expect(page.getByTestId('range')).toContainText(`of ${customers}`)
  await expect(page.locator('tbody tr').filter({ hasNotText: 'Customer' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Add contact' }).click()
  await page.getByLabel('Name').fill('Aaron Aardvark')
  await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click()
  await expect(firstColumn(page).first()).toHaveText('Aaron Aardvark')
  await expect.poll(() => count('Customer')).toBe(customers + 1)
  expect(await count('Lead')).toBe(leads)
})

test('columns sort both ways, with blanks last', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Rows per page' }).click()
  await page.getByRole('option', { name: '100' }).click()
  await expect(firstColumn(page)).toHaveCount(100)
  await page.getByRole('button', { name: 'Name' }).click()
  await expect(page).toHaveURL(/dir=desc/)
  await expect(async () => {
    const names = await firstColumn(page).allTextContents()
    expect(names).toEqual([...names].sort().reverse())
  }).toPass()
  await page.getByRole('button', { name: 'Email' }).click()
  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByTestId('range')).toHaveText('101-120 of 120')
  await expect(page.locator('tbody tr td:nth-child(4)').last()).toHaveText('')
})
