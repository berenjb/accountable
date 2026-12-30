const whole = new Intl.NumberFormat('en-US')
const day = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })

export const formatCount = (count: number) => whole.format(count)

/** "$12,500" */
export const formatMoney = (dollars: number) => `$${whole.format(Math.round(dollars))}`

/** "$84K" or "$1.2M" */
export function formatMoneyShort(dollars: number): string {
  if (Math.round(dollars) < 1_000) return formatMoney(dollars)
  const thousands = Math.round(dollars / 1_000)
  // $999,999 rounds up to a million, not to "$1000K"
  return thousands < 1_000 ? `$${thousands}K` : `$${(dollars / 1_000_000).toFixed(1)}M`
}

/** "1 deal", "3 deals", "4 activities" */
export function plural(count: number, word: string): string {
  const many = /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`
  return `${formatCount(count)} ${count === 1 ? word : many}`
}

/** A date with no time, such as "2026-03-12", taken as that day here and not in UTC. */
export function parseDay(iso: string): Date {
  const [year, month, date] = iso.split('-').map(Number)
  return new Date(year, month - 1, date)
}

/** "Mar 12, 2026", from a date with no time */
export const formatDay = (iso: string) => day.format(parseDay(iso))

/** "Mar 12, 2026, 3:05 PM", from a moment in time */
export const formatMoment = (iso: string) => `${day.format(new Date(iso))}, ${time.format(new Date(iso))}`

/** "2 hours ago" */
export function formatAgo(iso: string, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(iso).getTime()) / 60_000)
  if (minutes < -1) return formatMoment(iso)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return `${plural(minutes, 'minute')} ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${plural(hours, 'hour')} ago`
  const days = Math.floor(hours / 24)
  return days < 30 ? `${plural(days, 'day')} ago` : day.format(new Date(iso))
}

const pad = (number: number) => String(number).padStart(2, '0')

/** "2026-03-12", the way date fields and the API write it */
export const toIsoDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function isoDayFromToday(days = 0): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return toIsoDay(date)
}

/** "2026-03-12T15:05", the way date and time fields write it */
export const toLocalInput = (date: Date) => `${toIsoDay(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`
