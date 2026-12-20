import { median } from '../audio/timing'
import type { Attempt, PracticeSession } from '../data/db'
import { CHROMATIC, INTERVALS } from '../theory/ear'
import { positions } from '../theory/fretboard'
import { accuracy } from './adaptive'
import { calendarGrid, dayNumber, localDate } from './calendar'

export type Area = 'notes' | 'triads' | 'ear' | 'audiation' | 'soloing' | 'numbers' | 'groove'

/** The skill map's areas; `target` is what 100 means (SPEC's success targets, and the groove ladder's). */
export const AREAS: readonly { id: Area; name: string; target: string }[] = [
  { id: 'notes', name: 'Fretboard notes', target: 'Name any note on any fret in under 2 seconds' },
  {
    id: 'triads',
    name: 'Triads',
    target: 'Every major, minor and diminished triad in all inversions on 4 string sets, at 80 bpm',
  },
  { id: 'ear', name: 'Ear', target: 'Name degrees 1 to 7 over a drone with 90% accuracy' },
  {
    id: 'audiation',
    name: 'Audiation',
    target: 'Sing a 4-note phrase and find it on the guitar within 3 tries',
  },
  {
    id: 'soloing',
    name: 'Soloing',
    target: 'Land a chord tone on beat 1 of every change over a blues and over 1 5 6- 4',
  },
  { id: 'numbers', name: 'Numbers', target: 'Hear a 4-chord progression and write it in numbers' },
  {
    id: 'groove',
    name: 'Groove',
    target: 'Clean 8-bar reps at 100 bpm constant motion and 90 bpm gap click',
  },
]

/** The tempo each laddered drill aims for (CLAUDE.md, Phase 6 plan); exercises match by prefix. */
export const TEMPO_TARGETS: Record<string, number> = {
  'rhythm-motion': 100,
  'rhythm-gap': 90,
  'ear-call': 100,
}

/** Tries per area that mastery looks at. */
const RECENT = 40

const byTime = (a: Attempt, b: Attempt) => a.time - b.time
/** Graded the way adaptive's accuracy counts it: an untimed unsure says nothing. */
export const graded = (a: Attempt) => accuracy([a]) !== null
const ratio = (x: number | null, of: number) => (x === null ? null : Math.min(1, x / of))
/** Mean credit over the graded tries: a pass earns `credit(a)` (0–1), anything else 0. */
function score(xs: Attempt[], credit: (a: Attempt) => number) {
  const g = xs.filter(graded)
  return g.length ? g.reduce((s, a) => s + (a.result === 'pass' ? credit(a) : 0), 0) / g.length : null
}
// A pass with no tempo or time earns half: how fast it was is unknown.
const UNKNOWN = 0.5

/** Mastery 0–100 per area from the last 40 tries of its drills up to `now` (100 = the target is met); null = no data. */
export function mastery(attempts: Attempt[], now: number): Record<Area, number | null> {
  const sorted = attempts.filter((a) => a.time <= now).sort(byTime)
  const recent = (is: RegExp) => sorted.filter((a) => is.test(a.exercise)).slice(-RECENT)
  const out: Record<Area, number | null> = {
    // notes: mean over finds of pass × min(1, 2 s / time to find).
    notes: score(recent(/^notes-find$/), (a) => (a.ms === undefined ? UNKNOWN : Math.min(1, 2000 / a.ms))),
    // triads: mean over triad tries of pass × min(1, bpm / 80); the stage 2 capstone runs at 80.
    triads: score(recent(/^(triads-|capstone-2$)/), (a) => {
      const bpm = a.bpm ?? (a.exercise === 'capstone-2' ? 80 : undefined)
      return bpm === undefined ? UNKNOWN : Math.min(1, bpm / 80)
    }),
    // ear: degrees named right (drills and review cards), over the 90% aimed for.
    ear: ratio(accuracy(recent(/^(ear|review)-degree-name$/)), 0.9),
    // audiation: the chance of a sung answer right within 3 tries, 1 − (1 − accuracy)³, over 90%.
    audiation: ratio(
      ((p) => (p === null ? null : 1 - (1 - p) ** 3))(accuracy(recent(/(-sing|^ear-sing-play)$/))),
      0.9,
    ),
    // soloing: solo takes passing their card's check (landing the changes), over 90%.
    soloing: ratio(accuracy(recent(/^solo-/)), 0.9),
    // numbers: progressions named right by ear (drill and review cards), over 90%.
    numbers: ratio(accuracy(recent(/^(ear|review)-progression$/)), 0.9),
    // groove: mean over reps of clean × min(1, bpm / the drill's ladder target).
    groove: score(recent(/^rhythm-(motion|gap)$/), (a) =>
      Math.min(1, (a.bpm ?? 0) / TEMPO_TARGETS[a.exercise]!),
    ),
  }
  return Object.fromEntries(
    Object.entries(out).map(([k, v]) => [k, v === null ? null : Math.round(100 * v)]),
  ) as Record<Area, number | null>
}

/** The best clean tempo of each day for the exercises starting with `exercise`, oldest first. */
export function tempoHistory(attempts: Attempt[], exercise: string): { date: string; bpm: number }[] {
  const best = new Map<string, number>()
  for (const a of [...attempts].sort(byTime)) {
    if (!a.exercise.startsWith(exercise) || a.result !== 'pass' || a.bpm === undefined) continue
    const date = localDate(a.time)
    best.set(date, Math.max(best.get(date) ?? 0, a.bpm))
  }
  return [...best].map(([date, bpm]) => ({ date, bpm }))
}

export interface Tally {
  label: string
  right: number
  tries: number
}

/** Right and tried per label, in `order`; labels never tried are left out. */
function tally(xs: Attempt[], label: (item: string) => string, order: readonly string[]): Tally[] {
  const by = new Map(order.map((l) => [l, { label: l, right: 0, tries: 0 }]))
  for (const a of xs.filter(graded)) {
    const t = by.get(label(a.item))
    if (!t) continue
    t.tries++
    if (a.result === 'pass') t.right++
  }
  return [...by.values()].filter((t) => t.tries)
}

/** Naming by ear: by degree (drone degrees and the degree cards, item '5 in G') and by interval (item 'm3 up'). */
export function earAccuracy(attempts: Attempt[]): { degrees: Tally[]; intervals: Tally[] } {
  const named = (is: RegExp) => attempts.filter((a) => is.test(a.exercise))
  return {
    degrees: tally(named(/^(ear|review)-degree-name$/), (i) => i.split(' in ')[0]!, CHROMATIC),
    intervals: tally(
      named(/^ear-interval-name$/),
      (i) => i.split(' ')[0]!,
      INTERVALS.map((i) => i.short),
    ),
  }
}

/**
 * Exercises whose `ms` is a signed offset from the grid (− early, + late): groove reps and solo takes, both the
 * median of their notes. Call and response saves an unsigned mean, and Find the note a reaction time.
 */
const TIMING = /^(rhythm|solo)-/

/** Timing offsets per Monday week, the last `weeks` weeks to the one holding `today`, oldest first. */
export function timingByWeek(
  attempts: Attempt[],
  weeks: number,
  today: string,
): { week: string; ms: number[] }[] {
  const out = calendarGrid(today, weeks).map((w) => ({ week: w[0]!, ms: [] as number[] }))
  const first = dayNumber(out[0]!.week)
  for (const a of [...attempts].sort(byTime)) {
    if (!TIMING.test(a.exercise) || a.ms === undefined) continue
    out[Math.floor((dayNumber(localDate(a.time)) - first) / 7)]?.ms.push(a.ms)
  }
  return out
}

const BLOCK_AREA: Partial<Record<string, Area>> = {
  groove: 'groove',
  climb: 'triads',
  box: 'triads',
  notes: 'notes',
  ear: 'ear',
  vocab: 'audiation',
  solo: 'soloing',
}

/** Minutes played per area, from the sessions' blocks; tune, review, create and reflect are `other`. */
export function minutesByArea(sessions: PracticeSession[]): Record<Area | 'other', number> {
  const out: Record<Area | 'other', number> = Object.fromEntries(
    [...AREAS.map((a) => a.id), 'other'].map((k) => [k, 0]),
  ) as Record<Area | 'other', number>
  for (const b of sessions.flatMap((s) => s.blocks)) out[BLOCK_AREA[b.id] ?? 'other'] += b.seconds / 60
  return out
}

/**
 * Find the note per position, keyed 'string:fret' (absolute frets): its tries, passes and median time of the
 * mic-timed finds. Fret-note review cards save as Find the note too. The item names the note and string only
 * ('C on string 5'); 'anywhere' prompts name no string and are left out.
 * shortcut: assumes standard tuning, no capo and the lowest fret (open, not 12th), as the item keeps neither;
 * save the fret with the attempt if other tunings or capo practice should show on the map.
 */
export function fretHeat(
  attempts: Attempt[],
): Map<string, { right: number; tries: number; medianMs?: number }> {
  const cells = new Map<string, { right: number; tries: number; ms: number[] }>()
  for (const a of attempts) {
    const m = a.exercise === 'notes-find' && graded(a) && /^(\S+) on string (\d)$/.exec(a.item)
    if (!m) continue
    const string = Number(m[2])
    const frets = positions([{ note: m[1]!, degree: '1' }])
      .filter((p) => p.string === string)
      .map((p) => p.fret)
    if (!frets.length) continue
    const key = `${string}:${Math.min(...frets)}`
    const c = cells.get(key) ?? { right: 0, tries: 0, ms: [] }
    c.tries++
    if (a.result === 'pass') c.right++
    if (a.result === 'pass' && a.ms !== undefined) c.ms.push(a.ms)
    cells.set(key, c)
  }
  return new Map(
    [...cells].map(([k, { right, tries, ms }]) => [
      k,
      { right, tries, ...(ms.length > 0 && { medianMs: median(ms) }) },
    ]),
  )
}
