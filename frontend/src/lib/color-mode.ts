export type ColorMode = 'light' | 'dark'

// index.html reads this name too, before the app loads
const STORAGE_NAME = 'color-mode'

export const currentMode = (): ColorMode => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

export function switchTo(mode: ColorMode) {
  document.documentElement.dataset.theme = mode
  try {
    localStorage.setItem(STORAGE_NAME, mode)
  } catch {
    // The browser can refuse to store anything. The mode then lasts until the page is reloaded.
  }
}
