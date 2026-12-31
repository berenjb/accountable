import { Select as Radix } from 'radix-ui'
import { Check, ChevronDown } from 'lucide-react'
import { useId, type ComponentProps, type ReactNode } from 'react'

export const INPUT_LOOK =
  'w-full rounded-control bg-page px-3 outline-none focus:ring-2 focus:ring-cerulean aria-invalid:ring-2 aria-invalid:ring-raspberry-deep'

/** What a control needs so its label and error message belong to it. */
export type ControlProps = { id: string; 'aria-invalid'?: true; 'aria-describedby'?: string; 'aria-required'?: true }

type FieldProps = {
  label: string
  required?: boolean
  error?: { message?: string }
  className?: string
  children: (control: ControlProps) => ReactNode
}

export function Field({ label, required, error, className = '', children }: FieldProps) {
  const id = useId()
  const message = error?.message
  return (
    <div className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-label font-medium text-muted">
        {label}
        {required && (
          <span aria-hidden className="text-raspberry-deep">
            {' '}
            *
          </span>
        )}
      </label>
      {children({
        id,
        ...(required ? { 'aria-required': true } : {}),
        ...(message ? { 'aria-invalid': true, 'aria-describedby': `${id}-error` } : {}),
      })}
      {message && (
        <p id={`${id}-error`} className="text-label font-medium text-raspberry-deep">
          {message}
        </p>
      )}
    </div>
  )
}

export function TextInput({ className = '', ...props }: ComponentProps<'input'>) {
  return <input type="text" autoComplete="off" className={`${INPUT_LOOK} h-9 ${className}`} {...props} />
}

export function TextArea({ className = '', ...props }: ComponentProps<'textarea'>) {
  return <textarea rows={3} className={`${INPUT_LOOK} thin-scroll resize-y py-2 ${className}`} {...props} />
}

type SelectProps<Option extends string> = Partial<ControlProps> & {
  value: Option
  options: readonly Option[]
  onChange: (value: Option) => void
  'aria-label'?: string
  className?: string
}

export function Select<Option extends string>({
  value,
  options,
  onChange,
  className = '',
  ...control
}: SelectProps<Option>) {
  return (
    <Radix.Root value={value} onValueChange={(next) => onChange(next as Option)}>
      <Radix.Trigger className={`${INPUT_LOOK} flex h-9 items-center justify-between gap-2 ${className}`} {...control}>
        <Radix.Value />
        <ChevronDown aria-hidden className="size-4 shrink-0 text-muted" />
      </Radix.Trigger>
      <Radix.Portal>
        <Radix.Content
          position="popper"
          sideOffset={4}
          className="z-30 min-w-(--radix-select-trigger-width) rounded-control bg-panel p-1 shadow-float"
        >
          <Radix.Viewport>
            {options.map((option) => (
              <Radix.Item
                key={option}
                value={option}
                className="flex h-8 items-center justify-between gap-3 rounded-chip px-2.5 outline-none data-highlighted:bg-page"
              >
                <Radix.ItemText>{option}</Radix.ItemText>
                <Radix.ItemIndicator>
                  <Check aria-hidden className="size-4" />
                </Radix.ItemIndicator>
              </Radix.Item>
            ))}
          </Radix.Viewport>
        </Radix.Content>
      </Radix.Portal>
    </Radix.Root>
  )
}
