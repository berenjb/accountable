import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, vi } from 'vitest'

// jsdom has no layout, so it leaves these out. Radix, Recharts and dnd-kit call them.
class NoObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
vi.stubGlobal('ResizeObserver', NoObserver)
Element.prototype.scrollIntoView = () => {}
Element.prototype.hasPointerCapture = () => false
Element.prototype.releasePointerCapture = () => {}
window.scrollTo = () => {}

afterEach(() => {
  cleanup()
  // Messages outlive the screen, so without this one test would see those of the last
  toast.dismiss()
})
