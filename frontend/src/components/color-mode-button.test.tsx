import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { ColorModeButton } from './color-mode-button'

const page = document.documentElement
const button = (name: string) => screen.getByRole('button', { name })

afterEach(() => {
  delete page.dataset.theme
  localStorage.clear()
})

test('starts in light mode, and offers dark mode', () => {
  render(<ColorModeButton />)
  expect(page).not.toHaveAttribute('data-theme', 'dark')
  expect(button('Dark mode')).toBeVisible()
})

test('switches to dark mode and back, and saves each choice', async () => {
  render(<ColorModeButton />)
  await userEvent.click(button('Dark mode'))
  expect(page).toHaveAttribute('data-theme', 'dark')
  expect(Object.values({ ...localStorage })).toEqual(['dark'])
  await userEvent.click(button('Light mode'))
  expect(page).not.toHaveAttribute('data-theme', 'dark')
  expect(Object.values({ ...localStorage })).toEqual(['light'])
  expect(button('Dark mode')).toBeVisible()
})

test('still switches when the browser refuses to store the choice', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Storage is blocked', 'SecurityError')
  })
  render(<ColorModeButton />)
  await userEvent.click(button('Dark mode'))
  expect(page).toHaveAttribute('data-theme', 'dark')
  expect(button('Light mode')).toBeVisible()
})
