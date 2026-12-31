import { add, chooseFromRowMenu, expect, firstColumn, resetData, test } from './helpers'

test.beforeEach(async ({ page }) => {
  resetData()
  await page.goto('/organizations')
})

test('add, find, edit and delete an organization', async ({ page }) => {
  await page.getByRole('button', { name: 'Add organization' }).click()
  await page.getByLabel('Name').fill('Zephyr Tools')
  await page.getByLabel('Website').fill('zephyr.example')
  await page.getByLabel('Industry').fill('Manufacturing')
  await page.getByRole('dialog').getByRole('button', { name: 'Add organization' }).click()
  await expect(page.getByText('Zephyr Tools was added')).toBeVisible()

  await page.getByRole('searchbox').fill('zephyr')
  await expect(firstColumn(page)).toHaveText(['Zephyr Tools'])
  await expect(page.getByRole('link', { name: 'zephyr.example' })).toHaveAttribute('href', 'https://zephyr.example')

  await chooseFromRowMenu(page, 'Zephyr Tools', 'Edit')
  await expect(page.getByLabel('Industry')).toHaveValue('Manufacturing')
  await page.getByLabel('Name').fill('Zephyr Works')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('Zephyr Works was saved')).toBeVisible()
  await expect(firstColumn(page)).toHaveText(['Zephyr Works'])
  await page.reload()
  await expect(firstColumn(page)).toHaveText(['Zephyr Works'])

  await chooseFromRowMenu(page, 'Zephyr Works', 'Delete')
  await expect(page.getByRole('dialog', { name: 'Delete Zephyr Works?' })).toContainText('It has no contacts or deals.')
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(page.getByText('Zephyr Works was deleted')).toBeVisible()
  await expect(page.getByText('No organizations match "zephyr".')).toBeVisible()
  await page.getByRole('button', { name: 'Clear search', exact: true }).click()
  await expect(page.getByTestId('range')).toHaveText('1-25 of 40')
  await expect(page).toHaveURL('/organizations')
})

test('deleting does to linked records what the dialog says', async ({ page, request }) => {
  const { id } = await add(request, 'organizations', { name: 'Acme' })
  const dana = await add(request, 'contacts', { name: 'Zz Dana', organization_id: id })
  const deal = await add(request, 'deals', {
    name: 'Zz renewal',
    organization_id: id,
    value: 100,
    main_contact_id: dana.id,
  })
  await add(request, 'activities', { kind: 'Note', description: 'One', deal_id: deal.id })
  await add(request, 'activities', { kind: 'Note', description: 'Two', deal_id: deal.id })
  await add(request, 'activities', { kind: 'Note', description: 'On Dana', contact_id: dana.id })
  await page.reload()

  await chooseFromRowMenu(page, 'Acme', 'Delete')
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    'This also deletes its 1 deal and its 2 activities. Its 1 contact is kept, with no organization.',
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('link', { name: 'Acme' })).toBeVisible()

  await chooseFromRowMenu(page, 'Acme', 'Delete')
  await dialog.getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Acme was deleted')).toBeVisible()
  await page.goto('/deals?search=zz')
  await expect(page.getByText('No deals match')).toBeVisible()
  await page.goto(`/contacts/${dana.id}`)
  await expect(page.getByText('On Dana')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Details' })).not.toContainText('Acme')
})

test('sorting, pages and page sizes stay in the address', async ({ page }) => {
  await page.getByRole('button', { name: 'Open value' }).click()
  await expect(page.getByRole('columnheader', { name: 'Open value' })).toHaveAttribute('aria-sort', 'ascending')
  await page.getByRole('button', { name: 'Open value' }).click()
  await expect(page.getByRole('columnheader', { name: 'Open value' })).toHaveAttribute('aria-sort', 'descending')
  await expect(page.locator('tbody[aria-busy=true]')).toHaveCount(0)
  await expect(async () => {
    const values = (await page.locator('tbody tr td:nth-child(6)').allTextContents()).map((text) =>
      Number(text.replace(/\D/g, '')),
    )
    expect(values).toHaveLength(25)
    expect(values).toEqual([...values].sort((a, b) => b - a))
  }).toPass()

  await page.getByRole('button', { name: 'Next page' }).click()
  await expect(page.getByTestId('range')).toHaveText('26-40 of 40')
  await expect(page).toHaveURL('/organizations?sort=open_value&dir=desc&page=2')
  const second = await firstColumn(page).allTextContents()

  await firstColumn(page).first().getByRole('link').click()
  await expect(page.getByRole('region', { name: 'Timeline' })).toBeVisible()
  await page.goBack()
  await expect(firstColumn(page)).toHaveText(second)
  await page.reload()
  await expect(firstColumn(page)).toHaveText(second)
  await page.goBack()
  await expect(page.getByTestId('range')).toHaveText('1-25 of 40')

  await page.getByRole('combobox', { name: 'Rows per page' }).click()
  await page.getByRole('option', { name: '50' }).click()
  await expect(firstColumn(page)).toHaveCount(40)
  await expect(page.getByRole('button', { name: 'Next page' })).toBeDisabled()
})

test('a click on a row opens it, and Escape closes the form without saving', async ({ page }) => {
  await page.getByRole('row').nth(1).getByRole('cell').nth(1).click()
  await expect(page).toHaveURL(/\/organizations\/\d+$/)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const name = await page.getByLabel('Name').inputValue()
  await page.getByLabel('Name').fill('Changed')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name)
})
