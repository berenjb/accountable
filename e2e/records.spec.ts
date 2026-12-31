import { add, days, expect, resetData, test } from './helpers'

let acme: { id: number }, dana: { id: number }, deal: { id: number }

test.beforeAll(async ({ request }) => {
  resetData()
  acme = await add(request, 'organizations', {
    name: 'Acme',
    website: 'acme.example',
    industry: 'Tools',
    notes: 'Line one\nLine two',
  })
  dana = await add(request, 'contacts', {
    name: 'Dana Zed',
    email: 'dana@acme.example',
    job_title: 'Buyer',
    organization_id: acme.id,
  })
  deal = await add(request, 'deals', {
    name: 'Acme renewal',
    organization_id: acme.id,
    main_contact_id: dana.id,
    value: 2000,
    stage: 'Proposal',
    close_date: days(-3),
  })
  await add(request, 'activities', { kind: 'Call', description: 'Spoke to Dana', contact_id: dana.id })
  await add(request, 'activities', { kind: 'Note', description: 'About the renewal', deal_id: deal.id })
})

test('an organization shows its details, contacts, deals and one timeline', async ({ page }) => {
  await page.goto(`/organizations/${acme.id}`)
  await expect(page).toHaveTitle('Acme - Accountable')
  const website = page.getByRole('link', { name: 'acme.example' })
  await expect(website).toHaveAttribute('href', 'https://acme.example')
  await expect(website).toHaveAttribute('target', '_blank')
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('Buyer')
  await expect(page.getByRole('region', { name: 'Deals' }).getByText('Late')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')).toContainText([
    /Note on Acme renewal.*About the renewal/,
    /Call with Dana Zed.*Spoke to Dana/,
  ])
  await page.getByRole('region', { name: 'Contacts' }).getByRole('link', { name: 'Dana Zed' }).click()
  await expect(page).toHaveURL(`/contacts/${dana.id}`)
})

test('a contact shows their organization, deals and timeline', async ({ page }) => {
  await page.goto(`/contacts/${dana.id}`)
  await expect(page.getByRole('link', { name: 'dana@acme.example' })).toHaveAttribute(
    'href',
    'mailto:dana@acme.example',
  )
  await expect(page.getByRole('list', { name: 'Timeline entries' }).getByRole('listitem')).toHaveCount(2)
  await page.getByRole('region', { name: 'Deals' }).getByRole('link', { name: 'Acme renewal' }).click()
  await expect(page).toHaveURL(`/deals/${deal.id}`)
})

test('a deal shows its figures, its links and that it is late', async ({ page }) => {
  await page.goto(`/deals/${deal.id}`)
  await expect(page.getByText('Late', { exact: true })).toBeVisible()
  const details = page.getByRole('region', { name: 'Details' })
  for (const text of ['$2,000', '50%', '$1,000']) await expect(details.getByText(text, { exact: true })).toBeVisible()
  await expect(details.getByRole('link', { name: 'Dana Zed' })).toHaveAttribute('href', `/contacts/${dana.id}`)
  await details.getByRole('link', { name: 'Acme' }).click()
  await expect(page).toHaveURL(`/organizations/${acme.id}`)
})

test('"Add contact" and "Add deal" fill in the organization', async ({ page }) => {
  await page.goto(`/organizations/${acme.id}`)
  await page.getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByLabel('Organization')).toHaveText('Acme')
  await page.getByLabel('Name').fill('Lee Zed')
  await page.getByRole('dialog').getByRole('button', { name: 'Add contact' }).click()
  await expect(page.getByRole('region', { name: 'Contacts' })).toContainText('Lee Zed')

  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByLabel('Organization')).toHaveText('Acme')
  await page.getByLabel('Name').fill('Second deal')
  await page.getByLabel('Value').fill('300')
  await page.getByRole('dialog').getByRole('button', { name: 'Add deal' }).click()
  await expect(page.getByRole('region', { name: 'Deals' })).toContainText('Second deal')
})

test('deleting from a record goes back to its table', async ({ page, request }) => {
  const { id } = await add(request, 'contacts', { name: 'Zz Gone' })
  await page.goto(`/contacts/${id}`)
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page).toHaveURL('/contacts')
  await expect(page.getByText('Zz Gone was deleted')).toBeVisible()
})
