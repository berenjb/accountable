import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { Page, Panel } from '@/components/page'
import { Details, RecordActions, RecordLoading, type Detail } from '@/components/record'
import { RecordError } from '@/components/states'
import { Timeline } from '@/features/activities/timeline'
import { RelatedDeals } from '@/features/deals/related-deals'
import { isMissing } from '@/lib/api'
import { getContact } from './api'
import { ContactForm } from './contact-form'
import { DeleteContact } from './delete-contact'
import { StatusChip } from './status-chip'

const TABLE = { name: 'Contacts', path: '/contacts' }

export function ContactPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const { data: contact, error, refetch } = useQuery(getContact(id))
  const [open, setOpen] = useState<'edit' | 'delete'>()
  const close = () => setOpen(undefined)

  // A deleted record can still be in the cache, so a 404 counts for more than what is there
  if (error && (!contact || isMissing(error)))
    return <RecordError error={error} onRetry={refetch} record="Contact" table={TABLE} />
  if (!contact) return <RecordLoading title="Contact" />

  const details: Detail[] = [
    { label: 'Job title', value: contact.job_title },
    {
      label: 'Organization',
      value: contact.organization_id && (
        <Link className="link" to={`/organizations/${contact.organization_id}`}>
          {contact.organization_name}
        </Link>
      ),
    },
    { label: 'Phone', value: contact.phone && <span className="num text-small">{contact.phone}</span> },
    {
      label: 'Email',
      value: contact.email && (
        <a className="link" href={`mailto:${contact.email}`}>
          {contact.email}
        </a>
      ),
      wide: true,
    },
  ]

  return (
    <Page
      title={contact.name}
      beside={<StatusChip status={contact.status} />}
      actions={<RecordActions onEdit={() => setOpen('edit')} onDelete={() => setOpen('delete')} />}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-start gap-3">
        <div className="flex flex-col gap-3">
          <Panel title="Details">
            <Details items={details} />
          </Panel>
          <Panel title="Deals">
            <RelatedDeals deals={contact.deals} empty="Not the main contact on any deals." />
          </Panel>
        </div>
        <Panel title="Timeline">
          <Timeline of="contacts" id={id} />
        </Panel>
      </div>
      {open === 'edit' && <ContactForm contact={contact} onClose={close} />}
      {open === 'delete' && <DeleteContact contact={contact} onClose={close} onDeleted={() => navigate(TABLE.path)} />}
    </Page>
  )
}
