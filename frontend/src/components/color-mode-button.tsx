import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { currentMode, switchTo } from '@/lib/color-mode'

/** Named after the mode it switches to. Only its icon shows when the sidebar is folded. */
export function ColorModeButton() {
  const [mode, setMode] = useState(currentMode)
  const other = mode === 'dark' ? 'light' : 'dark'
  const name = other === 'dark' ? 'Dark mode' : 'Light mode'
  const Icon = other === 'dark' ? Moon : Sun
  return (
    <button
      type="button"
      title={name}
      className="mt-auto flex items-center gap-2.5 rounded-control px-2.5 py-1.75 font-medium text-muted hover:bg-page"
      onClick={() => {
        switchTo(other)
        setMode(other)
      }}
    >
      <Icon aria-hidden className="size-4 shrink-0" />
      <span className="max-[1280px]:sr-only">{name}</span>
    </button>
  )
}
