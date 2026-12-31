import { CircleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { isMissing } from '@/lib/api'
import { Button } from './button'
import { Page } from './page'

/** A light shape that stands in for content while it loads. */
export function Placeholder({ className = '' }: { className?: string }) {
  return <div data-testid="placeholder" className={`animate-pulse rounded-chip bg-page ${className}`} />
}

export function PlaceholderLines({ count, className = 'h-9' }: { count: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, index) => (
        <Placeholder key={index} className={className} />
      ))}
    </div>
  )
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 py-2 text-muted">
      <p>{children}</p>
      {action}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: Error; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 py-2">
      <p className="flex items-center gap-2">
        <CircleAlert aria-hidden className="size-4 shrink-0 text-raspberry-text" />
        {error.message}
      </p>
      <Button onClick={onRetry}>Try again</Button>
    </div>
  )
}

/** What a record's page shows when the record can't be loaded. */
export function RecordError({
  error,
  onRetry,
  record,
  table,
}: {
  error: Error
  onRetry: () => void
  record: string
  table: { name: string; path: string }
}) {
  const missing = isMissing(error)
  return (
    <Page title={missing ? `${record} not found` : record}>
      <div className="rounded-panel bg-panel px-4.5 py-3.5">
        {missing ? (
          <EmptyState
            action={
              <Link className="link font-medium" to={table.path}>
                Go to {table.name.toLowerCase()}
              </Link>
            }
          >
            {error.message}.
          </EmptyState>
        ) : (
          <ErrorState error={error} onRetry={onRetry} />
        )}
      </div>
    </Page>
  )
}
