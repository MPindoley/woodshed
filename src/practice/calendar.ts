import type { PracticeSession } from '../data/db'

/** Dates are local calendar days as 'YYYY-MM-DD'; the arithmetic runs in UTC so DST never shifts a day. */

const DAY = 24 * 3600 * 1000
const pad = (n: number) => String(n).padStart(2, '0')

/** The local calendar day of a moment (Date.now() style). */
export function localDate(ms: number) {
  const d = new Date(ms)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Days since 1970-01-01. */
export function dayNumber(date: string) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return Math.round(Date.UTC(y, m - 1, d) / DAY)
}

export function addDays(date: string, n: number) {
  return new Date((dayNumber(date) + n) * DAY).toISOString().slice(0, 10)
}

/**
 * A day in words, e.g. formatDay('2026-12-10', { weekday: 'long' }) = 'Thursday'. A day of the month from another year
 * than this one names its year.
 */
export function formatDay(date: string, options: Intl.DateTimeFormatOptions, locale?: string) {
  const dated = options.day && !date.startsWith(`${new Date().getFullYear()}-`)
  return new Date(dayNumber(date) * DAY).toLocaleDateString(locale, {
    ...(dated && { year: 'numeric' }),
    ...options,
    timeZone: 'UTC',
  })
}

/** 0 = Monday … 6 = Sunday (1970-01-01 was a Thursday). */
export const weekday = (date: string) => (dayNumber(date) + 3) % 7

/** The Monday of the week that holds `date`. */
export const mondayOf = (date: string) => addDays(date, -weekday(date))

/** The last `weeks` weeks, Monday first, ending with the week that holds `today` (its later days included). */
export function calendarGrid(today: string, weeks = 12): string[][] {
  const start = addDays(today, -weekday(today) - 7 * (weeks - 1))
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)),
  )
}

/** How many of the last 7 and 30 days (today included) were practiced. */
export function consistency(practiced: Set<string>, today: string) {
  const count = (days: number) =>
    Array.from({ length: days }, (_, i) => addDays(today, -i)).filter((d) => practiced.has(d)).length
  return { last7: count(7), last30: count(30) }
}

/** What was played today, once a session has reached its last block (Reflect); null before that. */
export function doneLine(sessions: PracticeSession[], today: string) {
  const mine = sessions.filter((s) => s.date === today && s.kind !== 'check')
  if (!mine.some((s) => s.blocks.some((b) => b.id === 'reflect'))) return null
  const blocks = mine.flatMap((s) => s.blocks)
  const minutes = Math.round(blocks.reduce((t, b) => t + b.seconds, 0) / 60)
  const of = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`
  return `Today is done: ${of(blocks.length, 'block')}, ${of(minutes, 'minute')} played.`
}
