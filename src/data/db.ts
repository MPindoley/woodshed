import { Dexie, type EntityTable } from 'dexie'
import type { TakeAudio } from '../audio/recorder'
import { median } from '../audio/timing'
import { localDate } from '../practice/calendar'
import type { HintLevel } from '../ui/settings'

/** One graded try at one drill item. */
export interface Attempt {
  id?: number
  /** Which drill, e.g. 'triads-find', 'notes-find'. */
  exercise: string
  /** What was asked, in words, e.g. 'C major, root position, strings 2-3-4'. */
  item: string
  /** Date.now() when graded. */
  time: number
  /** `unsure`: a groove rep the mic could not call clean; never a miss (it only moves the tempo ladder). */
  result: 'pass' | 'miss' | 'unsure'
  /** Passed by the mic, graded by the player, or a typed or clicked answer. */
  source: 'mic' | 'self' | 'answer'
  cents?: number
  ms?: number
  bpm?: number
  /** The Today session it was made in. */
  session?: number
  /** The neck's hint level when it was made (Today's hint fade). */
  hint?: HintLevel
}

/** One Today session, saved after every block so a session stopped halfway still counts. */
export interface PracticeSession {
  id?: number
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string
  /** Date.now() at Start. */
  started: number
  length: 20 | 40 | 60
  guitar?: 'electric' | 'acoustic'
  /** The blocks played so far and how long each ran. */
  blocks: { id: string; seconds: number }[]
  /** 1–5, from the Reflect block. */
  rating?: number
  note?: string
}

/** A spaced-repetition card's schedule (ts-fsrs state), keyed by card id ('fret:6:G'). */
export interface ReviewCard {
  id: string
  /** Next review, ms. */
  due: number
  /** The rest of the ts-fsrs card, dates as ms. */
  fsrs: Record<string, number>
  /** Date.now() of the first review. */
  added: number
}

/** A saved take: the mic audio and what's needed to rebuild its review. */
export interface TakeRecording {
  id?: number
  /** The drill, e.g. 'solo-thirds' or 'create'. */
  exercise: string
  time: number
  starred: boolean
  session?: number
  /** Mono 16-bit audio, resampled down to save room. */
  audio: TakeAudio
  /** The band and the analysed take, so the review can be rebuilt. */
  take: unknown
}

/** Practice data, on this device only (IndexedDB). */
export const db = new Dexie('woodshed') as Dexie & {
  attempts: EntityTable<Attempt, 'id'>
  sessions: EntityTable<PracticeSession, 'id'>
  cards: EntityTable<ReviewCard, 'id'>
  recordings: EntityTable<TakeRecording, 'id'>
}
db.version(1).stores({ attempts: '++id, [exercise+time]' })
db.version(2).stores({ attempts: '++id, [exercise+time], time', sessions: '++id, date' })
db.version(3).stores({
  attempts: '++id, [exercise+time], time',
  sessions: '++id, date',
  cards: 'id, due',
  recordings: '++id, exercise, time',
})

/** Stamped on every attempt saved: the running Today session and, in a hint-fade block, the neck's hint level. */
export const attemptContext: Pick<Attempt, 'session' | 'hint'> = {}

const listeners = new Set<(a: Attempt) => void>()
/** Hear each attempt as it is saved (the tempo ladder and hint fade follow them live); returns unsubscribe. */
export function onAttempt(fn: (a: Attempt) => void) {
  listeners.add(fn)
  return () => void listeners.delete(fn)
}

export async function saveAttempt(a: Omit<Attempt, 'id' | 'time'> & { time?: number }) {
  const full: Attempt = { time: Date.now(), ...attemptContext, ...a }
  listeners.forEach((fn) => fn(full))
  await db.attempts.add(full)
}

export function recentAttempts(exercise: string, days: number, now = Date.now()) {
  return db.attempts
    .where('[exercise+time]')
    .between([exercise, now - days * 24 * 3600 * 1000], [exercise, now], true, true)
    .toArray()
}

/** Attempts saved from `from` up to (not including) `to`, in ms. */
export const attemptsBetween = (from: number, to: number) =>
  db.attempts.where('time').between(from, to, true, false).toArray()

/** Insert or update a session; returns its id. */
export const saveSession = (s: PracticeSession) => db.sessions.put(s)

/** Local days since `since` (ms) with a session or any saved attempt. */
export async function practicedDates(since: number) {
  const [attempts, sessions] = await Promise.all([
    db.attempts.where('time').aboveOrEqual(since).toArray(),
    db.sessions.where('date').aboveOrEqual(localDate(since)).toArray(),
  ])
  const played = sessions.filter((s) => s.blocks.length).map((s) => s.date)
  return new Set([...attempts.map((a) => localDate(a.time)), ...played])
}

const TRIAD_DRILLS = ['triads-find', 'triads-progression', 'triads-climb']

/** The last 7 days in numbers: notes found (median time of the timed ones) and triad drills got right. */
export async function weekNumbers(now = Date.now()) {
  const found = (await recentAttempts('notes-find', 7, now)).filter((a) => a.result === 'pass')
  const times = found.flatMap((a) => (a.ms === undefined ? [] : [a.ms]))
  const triads = (await Promise.all(TRIAD_DRILLS.map((e) => recentAttempts(e, 7, now)))).flat()
  return {
    notes: { found: found.length, medianMs: times.length ? median(times) : null },
    triads: { right: triads.filter((a) => a.result === 'pass').length, total: triads.length },
  }
}

/** Every attempt and session as JSON, for a backup the player keeps (import comes in Phase 9). */
export async function exportJson() {
  const [attempts, sessions] = await Promise.all([
    db.attempts.orderBy('id').toArray(),
    db.sessions.orderBy('id').toArray(),
  ])
  return JSON.stringify(
    { app: 'woodshed', version: 2, exported: new Date().toISOString(), attempts, sessions },
    null,
    2,
  )
}

/** Ask the browser not to evict practice data under storage pressure (it may still say no). */
export function persistStorage() {
  return navigator.storage?.persist?.() ?? Promise.resolve(false)
}
