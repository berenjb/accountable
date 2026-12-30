import { useEffect, type ReactNode } from 'react'

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = `${title} - Accountable`
  }, [title])
}

type PageProps = {
  title: string
  /** Beside the title: marks, totals or the greeting */
  beside?: ReactNode
  actions?: ReactNode
  /** Fit the window, and let the parts inside scroll on their own */
  fixed?: boolean
  children: ReactNode
}

export function Page({ title, beside, actions, fixed, children }: PageProps) {
  usePageTitle(title)
  return (
    <main className={`flex min-w-0 flex-1 flex-col gap-3 px-4 pt-3.5 pb-4 ${fixed ? 'h-screen' : 'min-h-screen'}`}>
      <header className="flex min-h-9 shrink-0 items-center gap-5">
        <h1 className="min-w-0 truncate text-title font-semibold tracking-tight">{title}</h1>
        {beside}
        <div className="ml-auto flex shrink-0 gap-2">{actions}</div>
      </header>
      {children}
    </main>
  )
}

export function Panel({ title, action, className = '', children }: {
  title?: string
  action?: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <section aria-label={title} className={`rounded-panel bg-panel px-4.5 py-3.5 ${className}`}>
      {title && (
        <div className="mb-2 flex min-h-7 items-center justify-between gap-3">
          <h2 className="text-section font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}
