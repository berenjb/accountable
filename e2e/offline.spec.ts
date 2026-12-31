import { expect, resetData, test } from './helpers'

test('every page works without the internet', async ({ page, context }) => {
  resetData()
  const outside: string[] = []
  await context.route(
    (url) => url.hostname !== 'localhost',
    (route) => {
      outside.push(route.request().url())
      return route.abort()
    },
  )
  const pages = [
    '/',
    '/organizations',
    '/organizations/1',
    '/contacts',
    '/contacts/1',
    '/deals',
    '/deals/1',
    '/pipeline',
  ]
  for (const address of pages) {
    await page.goto(address)
    await page.waitForLoadState('networkidle')
    await expect(page.getByRole('main')).toBeVisible()
    await expect(page.getByTestId('placeholder')).toHaveCount(0)
  }
  await page.goto('/')
  await expect(page.getByText("Here's where sales stand")).toBeVisible()
  const fonts = await page.evaluate(async () => {
    await document.fonts.ready
    return [...document.fonts]
      .filter((font) => font.status === 'loaded')
      .map((font) => font.family.replace(/["']/g, ''))
  })
  expect(fonts).toEqual(
    expect.arrayContaining(['Instrument Sans Variable', 'JetBrains Mono Variable', 'Instrument Serif']),
  )
  expect(outside).toEqual([])
})
