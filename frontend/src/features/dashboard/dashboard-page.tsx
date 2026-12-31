import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Button } from '@/components/button'
import { Page, Panel } from '@/components/page'
import { ErrorState, Placeholder, PlaceholderLines } from '@/components/states'
import { DealForm } from '@/features/deals/deal-form'
import { getDashboard } from './api'
import { DealsChart, RevenueChart } from './charts'
import { Figures } from './figures'
import { FollowUpList } from './follow-up-list'
import { Funnel } from './funnel'
import { RecentActivity } from './recent-activity'

export function greeting(hour: number): string {
  const part = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'
  return `Good ${part}. Here's where sales stand.`
}

export function DashboardPage() {
  const { data, error, refetch } = useQuery(getDashboard)
  const [adding, setAdding] = useState(false)

  return (
    <Page
      title="Dashboard"
      beside={<p className="truncate font-serif text-greeting text-muted">{greeting(new Date().getHours())}</p>}
      actions={
        <Button look="primary" onClick={() => setAdding(true)}>
          <Plus aria-hidden />
          Add deal
        </Button>
      }
    >
      {error && !data ? (
        <Panel>
          <ErrorState error={error} onRetry={refetch} />
        </Panel>
      ) : (
        <>
          {data ? (
            <Figures data={data} />
          ) : (
            <section aria-label="Main figures" className="rounded-panel bg-panel px-4.5 py-3">
              <Placeholder className="h-[55.4px]" />
            </section>
          )}
          <Layout
            charts={
              data ? (
                <>
                  <h3 className="mt-1.5 font-semibold">Revenue won</h3>
                  <RevenueChart months={data.months} />
                  <h3 className="mt-1.5 font-semibold">Deals won</h3>
                  <DealsChart months={data.months} />
                </>
              ) : (
                <Placeholder className="mt-1.5 h-[380.6px]" />
              )
            }
            funnel={data ? <Funnel stages={data.funnel} /> : <Placeholder className="mt-5 h-44.5" />}
            followUps={
              data ? <FollowUpList followUps={data.follow_ups} /> : <PlaceholderLines count={11} className="h-10" />
            }
            recent={data ? <RecentActivity entries={data.recent} /> : <PlaceholderLines count={10} className="h-11" />}
          />
        </>
      )}
      {adding && <DealForm onClose={() => setAdding(false)} />}
    </Page>
  )
}

function Layout({
  charts,
  funnel,
  followUps,
  recent,
}: Record<'charts' | 'funnel' | 'followUps' | 'recent', ReactNode>) {
  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,1.1fr)_minmax(0,1fr)] gap-3">
      <div className="flex min-w-0 flex-col gap-3">
        <Panel tight title="Last 12 months">
          {charts}
        </Panel>
        <Panel tight title="Sales funnel" className="flex-1">
          <p className="text-label font-medium text-muted">
            Value that reached each stage, open or won in the last 12 months
          </p>
          {funnel}
        </Panel>
      </div>
      <Panel title="Follow-ups">{followUps}</Panel>
      <Panel title="Recent activity">{recent}</Panel>
    </div>
  )
}
