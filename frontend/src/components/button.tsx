import type { ComponentProps } from 'react'

const LOOKS = {
  primary: 'bg-green text-on-bright hover:bg-green-hover',
  quiet: 'bg-grey-tint text-ink hover:bg-cerulean-tint',
  danger: 'bg-raspberry-deep text-on-deep hover:bg-raspberry-hover',
}

type ButtonProps = ComponentProps<'button'> & { look?: keyof typeof LOOKS }

export function Button({ look = 'quiet', className = '', ...props }: ButtonProps) {
  return (
    <button
      type="button"
      className={`inline-flex h-9 items-center justify-center gap-2 rounded-control px-3.5 font-semibold whitespace-nowrap disabled:opacity-60 [&_svg]:size-4 ${LOOKS[look]} ${className}`}
      {...props}
    />
  )
}

/** A button with only an icon. The label is for screen readers and the tooltip. */
export function IconButton({ label, className = '', ...props }: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-7 shrink-0 place-items-center rounded-control hover:bg-ink/10 disabled:opacity-40 [&_svg]:size-4 ${className}`}
      {...props}
    />
  )
}
