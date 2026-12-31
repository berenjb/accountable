import { Dialog as Radix } from 'radix-ui'
import { X } from 'lucide-react'
import { useRef, type FormEventHandler, type ReactNode } from 'react'
import { Button, IconButton } from './button'

type DialogProps = {
  title: string
  description?: ReactNode
  /** What has the focus when the dialog opens, if not the close button */
  initialFocus?: () => HTMLElement | null
  onClose: () => void
  wide?: boolean
  children: ReactNode
}

/**
 * Shown for as long as it is rendered. Escape, Cancel and the close button call onClose.
 * A click outside does nothing, so that a slip of the mouse never loses what was typed.
 */
export function Dialog({ title, description, initialFocus, onClose, wide, children }: DialogProps) {
  return (
    <Radix.Root open onOpenChange={(open) => !open && onClose()}>
      <Radix.Portal>
        <Radix.Overlay className="fixed inset-0 z-20 grid place-items-center overflow-y-auto bg-ink/40 p-6">
          <Radix.Content
            className={`w-full rounded-panel bg-panel p-6 shadow-float outline-none ${wide ? 'max-w-[600px]' : 'max-w-[460px]'}`}
            onInteractOutside={(event) => event.preventDefault()}
            onOpenAutoFocus={(event) => {
              const target = initialFocus?.()
              if (!target) return
              event.preventDefault()
              target.focus()
            }}
            {...(description ? {} : { 'aria-describedby': undefined })}
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <Radix.Title className="text-section font-semibold break-words">{title}</Radix.Title>
              <Radix.Close asChild>
                <IconButton label="Close" className="-mt-1 -mr-1 text-muted">
                  <X />
                </IconButton>
              </Radix.Close>
            </div>
            {description && (
              <Radix.Description asChild>
                <div>{description}</div>
              </Radix.Description>
            )}
            {children}
          </Radix.Content>
        </Radix.Overlay>
      </Radix.Portal>
    </Radix.Root>
  )
}

type FormDialogProps = {
  title: string
  submitLabel: string
  saving: boolean
  /** A problem that doesn't belong to one field */
  error?: string
  onSubmit: FormEventHandler
  onClose: () => void
  wide?: boolean
  children: ReactNode
}

/** Opens with its first field ready to type in. */
export function FormDialog({ title, submitLabel, saving, error, onSubmit, onClose, wide, children }: FormDialogProps) {
  const form = useRef<HTMLFormElement>(null)
  return (
    <Dialog
      title={title}
      onClose={onClose}
      wide={wide}
      initialFocus={() => form.current && (form.current.elements[0] as HTMLElement)}
    >
      <form ref={form} noValidate onSubmit={onSubmit} className="flex flex-col gap-4">
        {children}
        {error && (
          <p role="alert" className="text-raspberry-deep">
            {error}
          </p>
        )}
        <div className="mt-1 flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" look="primary" disabled={saving}>
            {submitLabel}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}
