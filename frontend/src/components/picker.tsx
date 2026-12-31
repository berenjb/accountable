import { useQuery, keepPreviousData } from '@tanstack/react-query'
import { Popover } from 'radix-ui'
import { Check, ChevronDown, X } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { useDebounced } from '@/lib/use-debounced'
import { IconButton } from './button'
import { INPUT_LOOK, type ControlProps } from './fields'

export type Picked = { id: number; name: string }
export type PickerOption = Picked & { detail?: string | null }

type PickerProps = Partial<ControlProps> & {
  value: Picked | null
  onChange: (value: Picked | null) => void
  /** Names the list being searched, so its results can be cached */
  queryKey: readonly unknown[]
  search: (text: string) => Promise<PickerOption[]>
  placeholder: string
  /** Offer a way to choose nothing */
  clearable?: boolean
}

/** Chooses one record from a list that can be searched by typing. */
export function Picker({ value, onChange, queryKey, search, placeholder, clearable, ...control }: PickerProps) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [active, setActive] = useState(0)
  const listId = useId()
  const settled = useDebounced(text)
  const results = useQuery({
    queryKey: [...queryKey, 'picker', settled],
    queryFn: () => search(settled),
    enabled: open,
    placeholderData: keepPreviousData,
  })
  const options = results.data ?? []

  function change(next: boolean) {
    setOpen(next)
    setText('')
    setActive(0)
  }

  function choose(option: PickerOption) {
    onChange({ id: option.id, name: option.name })
    change(false)
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (step && options.length) {
      event.preventDefault()
      const next = (active + step + options.length) % options.length
      setActive(next)
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (event.key === 'Enter') {
      event.preventDefault()
      // Results for the earlier text may still be showing, so wait for the right ones
      if (options[active] && settled === text && !results.isPlaceholderData) choose(options[active])
    }
  }

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <div className="relative">
        <Popover.Trigger
          type="button"
          className={`${INPUT_LOOK} flex h-9 items-center justify-between gap-2 text-left ${value && clearable ? 'pr-16' : ''}`}
          {...control}
        >
          <span className={`truncate ${value ? '' : 'text-muted'}`}>{value?.name ?? placeholder}</span>
          <ChevronDown
            aria-hidden
            className={`size-4 shrink-0 text-muted ${value && clearable ? 'absolute right-3' : ''}`}
          />
        </Popover.Trigger>
        {value && clearable && (
          <IconButton label="Clear" className="absolute top-1 right-8 text-muted" onClick={() => onChange(null)}>
            <X />
          </IconButton>
        )}
      </div>
      {/* Not in a portal: inside a dialog, a list outside of it could not be scrolled */}
      <Popover.Content
        align="start"
        sideOffset={4}
        className="z-30 w-(--radix-popover-trigger-width) rounded-control bg-panel p-1.5 shadow-float"
      >
        <input
          role="combobox"
          aria-label="Search"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={options[active] && `${listId}-${active}`}
          autoComplete="off"
          placeholder="Type to search"
          className={`${INPUT_LOOK} h-8`}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            setActive(0)
          }}
          onKeyDown={onKeyDown}
        />
        <div id={listId} role="listbox" className="thin-scroll mt-1 max-h-52 overflow-y-auto">
          {options.map((option, index) => (
            // The focus stays in the search box, so the options are not stops for the Tab key
            <button
              key={option.id}
              id={`${listId}-${index}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={option.id === value?.id}
              onClick={() => choose(option)}
              onMouseMove={() => setActive(index)}
              className={`flex w-full items-center gap-2 rounded-chip px-2.5 py-1.5 text-left ${index === active ? 'bg-page' : ''}`}
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate">{option.name}</span>
                {option.detail && <span className="block truncate text-label text-muted">{option.detail}</span>}
              </span>
              {option.id === value?.id && <Check aria-hidden className="size-4 shrink-0" />}
            </button>
          ))}
        </div>
        {results.isSuccess && options.length === 0 && <p className="px-2.5 py-1.5 text-muted">Nothing matches.</p>}
        {results.isError && <p className="px-2.5 py-1.5 text-raspberry-deep">{results.error.message}</p>}
      </Popover.Content>
    </Popover.Root>
  )
}
