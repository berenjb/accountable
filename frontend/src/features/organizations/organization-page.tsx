import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Button } from '@/components/button'
import { Page, Panel } from '@/components/page'
import { Details, RecordActions, RecordLoading, type Detail } from '@/components/record'
import { EmptyState, RecordError } from '@/components/states'
import { Timeline } from '@/features/activities/timeline'
import { ContactForm } from '@/features/contacts/contact-form'
import { StatusChip } from '@/features/contacts/status-chip'
import { DealForm } from '@/features/deals/deal-form'
import { RelatedDeals } from '@/features/deals/related-deals'
import { isMissing } from '@/lib/api'
import { getOrganization } from './api'
import { DeleteOrganization } from './delete-organization'
import { OrganizationForm } from './organization-form'
import { Website } from './website'

const TABLE = { name: 'Organizations', path: '/organizations' }

export function OrganizationPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: organization, error, refetch } = useQuery(getOrganization(id))
  const [open, setOpen] = useState<'edit' | 'delete' | 'contact' | 'deal'>()
  const close = () => setOpen(undefined)

  // A deleted record can still be in the cache, so a 404 counts for more than what is there
  if (error && (!organization || isMissing(error)))
    return <RecordError error={error} onRetry={refetch} record="Organization" table={TABLE} />
  if (!organization) return <RecordLoading title="Organization" />

  const details: Detail[] = [
    { label: 'Industry', value: organization.industry },
    { label: 'Website', value: organization.website && <Website address={organization.website} /> },
    {
      label: 'Notes',
      value: organization.notes && <span className="whitespace-pre-line">{organization.notes}</span>,
      wide: true,
    },
  ]

  return (
    <Page
      title={organization.name}
      actions={<RecordActions onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')} />}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-3">
        <div className="flex flex-col gap-3">
          <Panel title="Details">
            <Details items={details} />
          </Panel>
          <Panel
            title="Contacts"
            action={
              <Button onClick={() => setOpen('contact')}>
                <Plus aria-hidden />
                Add contact
              </Button>
            }
          >
            {organization.contacts.length === 0 && <EmptyState>No contacts at this organization yet.</EmptyState>}
            <ul className="-mx-2.5">
              {organization.contacts.map((contact) => (
                <li key={contact.id} className="flex items-center gap-3 rounded-control px-2.5 py-1.5 hover:bg-page">
                  <div className="min-w-0 flex-1">
                    <Link className="block truncate font-medium hover:underline" to={`/contacts/${contact.id}`}>
                      {contact.name}
                    </Link>
                    <p className="truncate text-small text-muted">{contact.job_title}</p>
                  </div>
                  <StatusChip status={contact.status} />
                </li>
              ))}
            </ul>
          </Panel>
          <Panel
            title="Deals"
            action={
              <Button onClick={() => setOpen('deal')}>
                <Plus aria-hidden />
                Add deal
              </Button>
            }
          >
            <RelatedDeals deals={organization.deals} empty="No deals with this organization yet." />
          </Panel>
        </div>
        <Panel title="Timeline">
          <Timeline of="organizations" id={id} />
        </Panel>
      </div>
      {open === 'edit' && <OrganizationForm organization={organization} onClose={close} />}
      {open === 'delete' && (
        <DeleteOrganization organization={organization} onClose={close} onDeleted={() => navigate(TABLE.path)} />
      )}
      {open === 'contact' && <ContactForm start={{ organization }} onClose={close} />}
      {open === 'deal' && <DealForm start={{ organization }} onClose={close} />}
    </Page>
  )
}
