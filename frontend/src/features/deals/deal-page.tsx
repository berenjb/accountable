import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Page, Panel } from '@/components/page'
import { Details, RecordActions, RecordLoading, type Detail } from '@/components/record'
import { RecordError } from '@/components/states'
import { Timeline } from '@/features/activities/timeline'
import { isMissing } from '@/lib/api'
import { formatDay, formatMoney } from '@/lib/format'
import { useSave } from '@/lib/queries'
import { getDeal, saveDeal, type Deal } from './api'
import { DealForm } from './deal-form'
import { DeleteDeal } from './delete-deal'
import { LateMark } from './marks'
import { STAGE_LOOKS, STAGES, type Stage } from './stages'

const TABLE = { name: 'Deals', path: '/deals' }

export function DealPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: deal, error, refetch } = useQuery(getDeal(id))
  const [open, setOpen] = useState<'edit' | 'delete'>()
  const close = () => setOpen(undefined)

  // A deleted record can still be in the cache, so a 404 counts for more than what is there
  if (error && (!deal || isMissing(error)))
    return <RecordError error={error} onRetry={refetch} record="Deal" table={TABLE} />
  if (!deal) return <RecordLoading title="Deal" />

  const figure = (text: string) => <span className="num text-section font-semibold">{text}</span>
  const details: Detail[] = [
    { label: 'Value', value: figure(formatMoney(deal.value)) },
    { label: 'Probability of close', value: figure(`${deal.probability}%`) },
    { label: 'Expected revenue', value: figure(formatMoney((deal.value * deal.probability) / 100)) },
    { label: 'Close date', value: figure(formatDay(deal.close_date)) },
    {
      label: 'Organization',
      value: (
        <Link className="link" to={`/organizations/${deal.organization_id}`}>
          {deal.organization_name}
        </Link>
      ),
    },
    {
      label: 'Main contact',
      value: deal.main_contact_id && (
        <Link className="link" to={`/contacts/${deal.main_contact_id}`}>
          {deal.main_contact_name}
        </Link>
      ),
    },
  ]

  return (
    <Page
      title={deal.name}
      beside={deal.late && <LateMark />}
      actions={<RecordActions onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')} />}
    >
      <StageControl deal={deal} />
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-3">
        <Panel title="Details">
          <Details items={details} />
        </Panel>
        <Panel title="Timeline">
          <Timeline of="deals" id={id} />
        </Panel>
      </div>
      {open === 'edit' && <DealForm deal={deal} onClose={close} />}
      {open === 'delete' && <DeleteDeal deal={deal} onClose={close} onDeleted={() => navigate(TABLE.path)} />}
    </Page>
  )
}

function StageControl({ deal }: { deal: Deal }) {
  const saving = useSave({
    save: (stage: Stage) => saveDeal(deal.id, { stage }),
    message: ({ name, stage }) => `${name} moved to ${stage}`,
  })
  const current = saving.isPending ? saving.variables : deal.stage
  return (
    <div role="group" aria-label="Stage" className="grid grid-cols-6 gap-1.5 rounded-panel bg-panel p-1.5">
      {STAGES.map((stage) => {
        const { fill, on, tint } = STAGE_LOOKS[stage]
        return (
          <button
            key={stage}
            type="button"
            aria-pressed={stage === current}
            disabled={saving.isPending}
            onClick={() => stage !== deal.stage && saving.mutate(stage)}
            className={`h-10 truncate rounded-control px-2 ${stage === current ? `${fill} ${on} text-column font-bold tracking-tight` : `${tint} font-medium text-ink hover:brightness-95`}`}
          >
            {stage}
          </button>
        )
      })}
    </div>
  )
}
