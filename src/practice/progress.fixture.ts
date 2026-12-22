// Attempts and sessions for the progress and weekly tests, and a seeded practice history for screenshots.
import type { Attempt, PracticeSession } from '../data/db'
import { seeded } from '../theory/phrases'
import { addDays, dayNumber } from './calendar'

/** A moment on a local day: 6 pm plus `minute` minutes. */
export function at(date: string, minute = 0) {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number]
  return new Date(y, m - 1, d, 18, minute).getTime()
}

export const attempt = (exercise: string, over: Partial<Attempt> = {}): Attempt => ({
  exercise,
  item: '',
  time: at('2026-12-14'),
  result: 'pass',
  source: 'self',
  ...over,
})

/** `n` attempts on one day, a minute apart, `pass` of them passing (first). */
export const attempts = (
  exercise: string,
  date: string,
  n: number,
  pass: number,
  over: Partial<Attempt> = {},
) =>
  Array.from({ length: n }, (_, i) =>
    attempt(exercise, { time: at(date, i), result: i < pass ? 'pass' : 'miss', ...over }),
  )

/** A session on `date` that played these blocks for these minutes. */
export const session = (date: string, minutes: Record<string, number>): PracticeSession => ({
  date,
  started: at(date),
  length: 20,
  blocks: Object.entries(minutes).map(([id, m]) => ({ id, seconds: m * 60 })),
})

const NOTES = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'F#', 'Bb']
const DEGREES = ['1', '2', '3', '4', '5', '6', '7', 'b3', 'b7']
const INTERVALS = ['M2', 'm3', 'M3', 'P4', 'P5', 'P8']
const KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#']
const SOLO = ['thirds', 'guide', 'three', 'space']

/**
 * Six weeks of mixed 20- and 40-minute sessions ending on `today`, about five days a week, getting slowly
 * better: groove tempos climb, finds get quicker, b3 and 6 stay the weakest degrees, intervals lag. Seeded, so it never changes.
 */
export function seededPractice(today = '2026-12-20', weeks = 6) {
  const random = seeded(66)
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)]!
  const out: { attempts: Attempt[]; sessions: PracticeSession[] } = { attempts: [], sessions: [] }
  const first = addDays(today, -7 * weeks + 1)
  for (let d = 0; d < 7 * weeks; d++) {
    const date = addDays(first, d)
    if (random() < 0.28) continue // a day off now and then
    const grow = d / (7 * weeks) // 0 → 1 over the history
    const long = random() < 0.3
    const day = dayNumber(date)
    const key = KEYS[Math.floor(d / 7) % KEYS.length]!
    let minute = 0
    const add = (exercise: string, ok: number, over: Partial<Attempt> = {}) =>
      out.attempts.push(
        attempt(exercise, { time: at(date, minute++), result: random() < ok ? 'pass' : 'miss', ...over }),
      )

    // Groove: 4 reps, the ladder's tempo climbing over the weeks, rushing less.
    const motion = day % 2 === 0
    const bpm = (motion ? 64 : 56) + 4 * Math.floor(grow * 7)
    for (let r = 0; r < 4; r++) {
      const clean = random() < 0.55 + grow * 0.3
      add(motion ? 'rhythm-motion' : 'rhythm-gap', 1, {
        item: '8 bars',
        source: 'mic',
        bpm,
        result: clean ? 'pass' : 'unsure',
        ms: Math.round((random() - 0.7 + grow * 0.5) * 30),
      })
    }
    // Review: fret notes (timed by the mic when passed) and a formula or two.
    for (let i = 0; i < 4; i++) {
      const ok = random() < 0.7 + grow * 0.25
      add('notes-find', 1, {
        item: `${pick(NOTES)} on string ${1 + Math.floor(random() * 6)}`,
        result: ok ? 'pass' : 'miss',
        source: ok ? 'mic' : 'self',
        ...(ok && { ms: Math.round(3400 - grow * 1800 + random() * 800) }),
      })
    }
    add('review-formula', 0.75, { item: pick(['Cmaj7', 'Dm7', 'G7', 'Bm7b5']) })
    // Ear: drone degrees, b3 and 6 lagging.
    for (let i = 0; i < 6; i++) {
      const degree = pick(DEGREES)
      const hard = degree === 'b3' || degree === '6'
      const item = `${degree} in ${key}`
      add('ear-degree-name', (hard ? 0.45 : 0.75) + grow * 0.15, { item, source: 'answer' })
      add('ear-degree-sing', 0.7 + grow * 0.2, { item, source: 'mic', cents: Math.round(random() * 30 - 15) })
      add('ear-degree-play', 0.85, { item })
    }
    if (day % 2 === 0)
      for (let i = 0; i < 5; i++)
        add('ear-interval-name', 0.55 + grow * 0.1, { item: `${pick(INTERVALS)} up`, source: 'answer' })
    // Application: two solo takes over the band.
    for (let i = 0; i < 2; i++)
      add(`solo-${SOLO[day % SOLO.length]}`, 0.5 + grow * 0.3, {
        item: `Solo in ${key}`,
        bpm: 80 + Math.round(grow * 8),
        ms: Math.round(random() * 40 - 15),
      })
    if (long) {
      for (let i = 0; i < 6; i++)
        add('triads-climb', 0.7 + grow * 0.2, { item: `${key} triads, strings 4-3-2` })
      for (let i = 0; i < 3; i++)
        add('ear-call-sing', 1, {
          item: 'Level 2: 1 b3 4 5',
          source: 'mic',
          bpm: 70 + Math.round(grow * 12),
          result: random() < 0.6 + grow * 0.2 ? 'pass' : 'unsure',
          ms: Math.round(random() * 60),
        })
      add('ear-progression', 0.6 + grow * 0.25, { item: `1 4 5 1 in ${key}`, source: 'answer' })
      add('ear-sing-play', 1, { item: '1 2 3 5', source: 'mic', result: random() < 0.7 ? 'pass' : 'unsure' })
    }
    const s = session(
      date,
      long
        ? { tune: 1, groove: 4, review: 3, climb: 4, ear: 7, vocab: 6, solo: 10, create: 3, reflect: 2 }
        : { tune: 1, groove: 4, review: 3, ear: 4, solo: 6, reflect: 2 },
    )
    out.sessions.push({ ...s, length: long ? 40 : 20, rating: 3 + Math.floor(random() * 3) })
  }
  return out
}
