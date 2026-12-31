import { ArrowRight, CircleAlert, Clock, Mail, Phone, StickyNote, UserCheck } from 'lucide-react'
import { Link } from 'react-router'
import { isoDayFromToday } from '@/lib/format'
import type { Entry, Kind } from './api'

const ICONS: Record<Kind, typeof Mail> = {
  Note: StickyNote,
  Call: Phone,
  Email: Mail,
  'Stage change': ArrowRight,
  'Became a customer': UserCheck,
}

export function KindIcon({ kind }: { kind: Kind }) {
  const Icon = ICONS[kind]
  return (
    <Icon
      aria-hidden
      className={`size-4 shrink-0 ${kind === 'Became a customer' ? 'text-green-text' : 'text-muted'}`}
    />
  )
}

/** A link to the contact or deal the entry was logged on */
export function RecordLink({ entry }: { entry: Entry }) {
  return entry.deal_id ? (
    <Link className="link" to={`/deals/${entry.deal_id}`}>
      {entry.deal_name}
    </Link>
  ) : (
    <Link className="link" to={`/contacts/${entry.contact_id}`}>
      {entry.contact_name}
    </Link>
  )
}

/** "Call with Dana Reyes" or "Note on Acme renewal" */
export function EntryTitle({ entry }: { entry: Entry }) {
  const person = entry.contact_id !== null
  const lead = {
    Note: 'Note on',
    Call: person ? 'Call with' : 'Call on',
    Email: person ? 'Email to' : 'Email on',
    'Stage change': '',
    'Became a customer': '',
  }[entry.kind]
  return (
    <>
      {lead} <RecordLink entry={entry} />
    </>
  )
}

export const OverdueMark = ({ count }: { count?: number }) => (
  <span className="inline-flex items-center gap-1 text-label font-semibold whitespace-nowrap text-raspberry-text">
    <CircleAlert aria-hidden className="size-3.25" />
    {count === undefined ? 'Overdue' : `${count} overdue`}
  </span>
)

export const TodayMark = ({ count }: { count?: number }) => (
  <span className="inline-flex items-center gap-1 text-label font-semibold whitespace-nowrap text-marigold-text">
    <Clock aria-hidden className="size-3.25" />
    {count === undefined ? 'Today' : `${count} today`}
  </span>
)

export function DueMark({ date }: { date: string }) {
  const today = isoDayFromToday()
  if (date < today) return <OverdueMark />
  return date === today ? <TodayMark /> : null
}
