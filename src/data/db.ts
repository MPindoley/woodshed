import { Dexie, type EntityTable } from 'dexie'
import type { TakeAudio } from '../audio/recorder'
import { median } from '../audio/timing'
import { localDate } from '../practice/calendar'
import type { UnitId } from '../practice/course'
import { levelOfStage, type LevelId } from '../practice/curriculum'
import type { Schedule } from '../practice/review'
import type { Lick } from '../theory/licks'
import type { Song } from '../theory/song'
import type { Idea, IdeaAudio } from './ideas'
import type { Track, TrackFile } from './tracks'
import type { HintLevel } from '../ui/settings'

/** One graded try at one drill item. */
export interface Attempt {
  id?: number
  /** Which drill, e.g. 'triads-find', 'notes-find'. */
  exercise: string
  /** What was asked, in words, e.g. 'C major, root position, strings 4-3-2'. */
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

/** One Today session, saved from its first finished block on, so a session stopped halfway still counts. */
export interface PracticeSession {
  id?: number
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string
  /** Date.now() at Start. */
  started: number
  /** Minutes planned: 20, 40 or 60 (about 12 for the re-entry check). */
  length: number
  /** `check`: the re-entry check, not a daily session. */
  kind?: 'check'
  /** The level the check placed, as confirmed. */
  placed?: LevelId
  guitar?: 'electric' | 'acoustic'
  /** The blocks played so far, how long each ran and the course unit it worked on. */
  blocks: { id: string; seconds: number; unit?: UnitId }[]
  /** The block it is in (its time so far may be the last of `blocks`); unset once the session has ended. */
  at?: string
  /** 1–5, from the Reflect block. */
  rating?: number
  note?: string
}

/** A saved take's details (the audio is kept apart, in `takeAudio`, so listing takes stays light). */
export interface TakeRecording {
  id?: number
  /** The drill, e.g. 'solo-thirds' or 'create'. */
  exercise: string
  time: number
  starred: boolean
  session?: number
  /** One line about the take, as the Solo block shows it. */
  summary: string
}

/** A saved take's audio and analysis, keyed by its recording id. */
export interface TakeData {
  id: number
  /** Mono 16-bit audio, resampled down to save room. */
  audio: TakeAudio
  /** The band and the analysed take, so the review can be rebuilt. */
  take: unknown
}

/** One of Matt's own licks, typed as tab on the Vocabulary page (the built-in catalog lives in code). */
export type OwnLick = Lick & { own: true; /** Date.now() when saved. */ time: number }

/** Practice data, on this device only (IndexedDB). */
export const db = new Dexie('woodshed') as Dexie & {
  attempts: EntityTable<Attempt, 'id'>
  sessions: EntityTable<PracticeSession, 'id'>
  cards: EntityTable<Schedule, 'id'>
  recordings: EntityTable<TakeRecording, 'id'>
  takeAudio: EntityTable<TakeData, 'id'>
  licks: EntityTable<OwnLick, 'id'>
  /** Matt's own songs: files he imported and charts he typed (the pieces live in code). */
  songs: EntityTable<Song, 'id'>
  /** What he caught on the Composition Pad, and its recordings. */
  ideas: EntityTable<Idea, 'id'>
  ideaAudio: EntityTable<IdeaAudio, 'id'>
  /** Recordings he opened at the transcription desk, and the files themselves. */
  tracks: EntityTable<Track, 'id'>
  trackFiles: EntityTable<TrackFile, 'id'>
}
db.version(1).stores({ attempts: '++id, [exercise+time]' })
db.version(2).stores({ attempts: '++id, [exercise+time], time', sessions: '++id, date' })
db.version(3).stores({
  attempts: '++id, [exercise+time], time',
  sessions: '++id, date',
  cards: 'id, due',
  recordings: '++id, exercise, time',
  takeAudio: 'id',
})
db.version(4).stores({ licks: 'id, time' })
// v5 (the course): the stages 2 to 7 became levels 1 to 8.
db.version(5).upgrade(async (tx) => {
  await tx
    .table('sessions')
    .toCollection()
    .modify((s) => {
      if (s.placed) s.placed = levelOfStage(s.placed)
    })
  await tx
    .table('licks')
    .toCollection()
    .modify((l) => {
      l.level = 8
      delete l.stage
    })
})

db.version(6).stores({ songs: 'id, time' })
db.version(7).stores({ ideas: 'id, time', ideaAudio: 'id', tracks: 'id, time', trackFiles: 'id' })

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

/** Local days since `since` (ms) with a session, a saved attempt or a saved take. */
export async function practicedDates(since: number) {
  const [attempts, sessions, takes] = await Promise.all([
    db.attempts.where('time').aboveOrEqual(since).toArray(),
    db.sessions.where('date').aboveOrEqual(localDate(since)).toArray(),
    db.recordings.where('time').aboveOrEqual(since).toArray(),
  ])
  const played = sessions.filter((s) => s.blocks.length).map((s) => s.date)
  // Free play saves takes, not attempts.
  return new Set([...[...attempts, ...takes].map((a) => localDate(a.time)), ...played])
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

/**
 * Every attempt, session, review card, own lick, own song, idea and transcription, the saved takes' details (no audio
 * of any kind), the settings
 * given and the Song Workshop's store (how he left each song, and the charts he is still typing), as JSON: a backup the
 * player keeps (import comes in Phase 9).
 */
export async function exportJson(settings?: object, workshop?: object) {
  const [attempts, sessions, cards, takes, licks, songs, ideas, tracks] = await Promise.all([
    db.attempts.orderBy('id').toArray(),
    db.sessions.orderBy('id').toArray(),
    db.cards.toArray(),
    db.recordings.orderBy('id').toArray(),
    db.licks.orderBy('time').toArray(),
    db.songs.orderBy('time').toArray(),
    db.ideas.orderBy('time').toArray(),
    db.tracks.orderBy('time').toArray(),
  ])
  // On one line: indented, a song takes 3½ times the room, and a hundred of them more than a string can hold.
  return JSON.stringify({
    app: 'woodshed',
    version: 7,
    exported: new Date().toISOString(),
    attempts,
    sessions,
    cards,
    takes,
    licks,
    songs,
    ideas,
    tracks,
    settings,
    workshop,
  })
}

/** Shown (after a ✗) wherever saving fails: why, in plain words, never the database's own error. */
export const NOT_SAVING =
  'This browser isn’t saving your practice. Use a normal window (not a private one), or free some space.'

/** Whether the browser keeps practice data, by writing one card and taking it back: false when IndexedDB is missing, blocked or full. */
export const canSave = () =>
  db
    .transaction('rw', db.cards, async () => {
      await db.cards.put({ id: 'probe' } as Schedule)
      await db.cards.delete('probe')
    })
    .then(
      () => true,
      () => false,
    )

/** Ask the browser not to evict practice data under storage pressure (it may still say no). */
export function persistStorage() {
  return navigator.storage?.persist?.() ?? Promise.resolve(false)
}
