import { median } from '../audio/timing'
import type { Attempt, PracticeSession } from '../data/db'
import { CHROMATIC, INTERVALS } from '../theory/ear'
import { positions } from '../theory/fretboard'
import { accuracy } from './adaptive'
import { calendarGrid, dayNumber, localDate, mondayOf } from './calendar'
import type { UnitId } from './course'

export type Area = 'notes' | 'triads' | 'ear' | 'audiation' | 'soloing' | 'numbers' | 'groove'

/**
 * The skill map's areas; `target` is what 100 means (SPEC's success targets, and the groove ladder's), and `speed` how
 * a target with a tempo or a time limit counts tries nobody timed.
 */
export const AREAS: readonly { id: Area; name: string; target: string; speed?: string }[] = [
  {
    id: 'notes',
    name: 'Fretboard notes',
    target: 'Name any note on any fret in under 2 seconds',
    speed: 'Speed needs the mic: a find graded by hand counts half.',
  },
  {
    id: 'triads',
    name: 'Triads',
    target: 'Every major, minor and diminished triad in all inversions on 4 string sets, at 80 bpm',
    speed: 'Untimed tries count half until you pass the level 1 capstone, which runs at 80 bpm.',
  },
  {
    id: 'ear',
    name: 'Ear',
    target: 'Name degrees 1 to 7 over a drone, and triad qualities, with 90% accuracy',
  },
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
    target: 'Clean reps at 100 bpm constant motion, 90 bpm gap click and 80 bpm rhythm lines',
    speed: 'Constant motion and the gap click need the mic: only the reps it timed count.',
  },
]

/** The tempo each laddered drill aims for (CLAUDE.md, Phase 6 plan; a unit's is its check's); exercises match by prefix. */
export const TEMPO_TARGETS: Record<string, number> = {
  'rhythm-motion': 100,
  'rhythm-gap': 90,
  'ear-call': 100,
  'unit-1.3': 70,
  'unit-1.4': 80,
  'unit-1.5': 60,
  'unit-1.7': 80,
  'unit-2.1': 90,
  'unit-2.6': 90,
  'unit-2.7': 70,
}

/** Tries per area that mastery looks at, and how many it needs before it says anything. */
const RECENT = 40
export const MIN_TRIES = 20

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

/** The drills each area is scored from. A unit's check and a lesson's question stay out, so nothing counts twice. */
const AREA_DRILLS: Record<Area, RegExp> = {
  notes: /^notes-find$/,
  triads: /^(triads-|capstone-2$)/,
  ear: /^((ear|review)-degree|ear-quality)-name$/,
  audiation: /(-sing|^ear-sing-play)$/,
  soloing: /^(solo-|lick-.+-(slow|positions|keys|solo)$)/,
  numbers: /^(ear|review)-progression$/,
  // The rhythm lines, the 12-bar form and the blues comping are the course's groove drills.
  groove: /^(rhythm-(motion|gap)|unit-(1\.4|2\.2|2\.6))$/,
}

/** The tries behind each area's mastery: the last 40 graded ones of its drills up to `now`, oldest first. */
export function areaAttempts(attempts: Attempt[], now: number): Record<Area, Attempt[]> {
  const sorted = attempts.filter((a) => a.time <= now).sort(byTime)
  return Object.fromEntries(
    AREAS.map(({ id }) => [
      id,
      sorted.filter((a) => AREA_DRILLS[id].test(a.exercise) && graded(a)).slice(-RECENT),
    ]),
  ) as Record<Area, Attempt[]>
}

/** An area's mastery: how many of its recent tries were right, and a score 0–100 once there are enough of them. */
export interface Mastery {
  score: number | null
  right: number
  tries: number
}

/**
 * Mastery per area from the last 40 graded tries of its drills up to `now`: 100 = the target is met; no score under 20
 * tries, as one good answer proves nothing.
 */
export function mastery(attempts: Attempt[], now: number): Record<Area, Mastery> {
  const recent = areaAttempts(attempts, now)
  // No triad drill keeps a tempo: the level 1 capstone, at 80 bpm, is what shows the speed.
  const upToTempo = attempts.some((a) => a.exercise === 'capstone-2' && a.result === 'pass' && a.time <= now)
  const out: Record<Area, number | null> = {
    // notes: mean over finds of pass × min(1, 2 s / time to find).
    notes: score(recent.notes, (a) => (a.ms === undefined ? UNKNOWN : Math.min(1, 2000 / a.ms))),
    // triads: mean over triad tries of pass × min(1, bpm / 80), or full marks untimed once up to tempo.
    triads: score(recent.triads, (a) =>
      a.bpm === undefined ? (upToTempo ? 1 : UNKNOWN) : Math.min(1, a.bpm / 80),
    ),
    // ear: degrees (drills and review cards) and triad qualities named right, over the 90% aimed for.
    ear: ratio(accuracy(recent.ear), 0.9),
    // audiation: the chance of a sung answer right within 3 tries, 1 − (1 − accuracy)³, over 90%.
    audiation: ratio(((p) => (p === null ? null : 1 - (1 - p) ** 3))(accuracy(recent.audiation)), 0.9),
    // soloing: solo takes passing their card's check (landing the changes) and lick steps passing, over 90%.
    soloing: ratio(accuracy(recent.soloing), 0.9),
    // numbers: progressions named right by ear (drill and review cards), over 90%.
    numbers: ratio(accuracy(recent.numbers), 0.9),
    // groove: mean over reps of clean × min(1, bpm / the drill's ladder target), or full marks without one.
    groove: score(recent.groove, (a) => {
      const target = TEMPO_TARGETS[a.exercise]
      return target ? Math.min(1, (a.bpm ?? 0) / target) : 1
    }),
  }
  return Object.fromEntries(
    AREAS.map(({ id }) => {
      const tries = recent[id].length
      const right = recent[id].filter((a) => a.result === 'pass').length
      return [id, { score: tries < MIN_TRIES ? null : Math.round(100 * out[id]!), right, tries }]
    }),
  ) as Record<Area, Mastery>
}

/** The best clean tempo of each day for the exercises starting with `exercise`, oldest first. */
export function tempoHistory(attempts: Attempt[], exercise: string): { date: string; bpm: number }[] {
  const clean = attempts.filter(
    (a) => a.exercise.startsWith(exercise) && a.result === 'pass' && a.bpm !== undefined,
  )
  return best(clean.sort(byTime).map((a) => ({ date: localDate(a.time), bpm: a.bpm! })))
}

/** The highest bpm of each date, in the order the dates first come. */
function best(points: { date: string; bpm: number }[]) {
  const by = new Map<string, number>()
  for (const { date, bpm } of points) by.set(date, Math.max(by.get(date) ?? 0, bpm))
  return [...by].map(([date, bpm]) => ({ date, bpm }))
}

/** `tempoHistory` for a chart: once it covers more than 12 weeks, the best of each week, dated by its Monday. */
export function tempoLine(attempts: Attempt[], exercise: string) {
  const days = tempoHistory(attempts, exercise)
  const weekly = days.length > 0 && dayNumber(days.at(-1)!.date) - dayNumber(days[0]!.date) > 12 * 7
  return { weekly, points: weekly ? best(days.map((d) => ({ ...d, date: mondayOf(d.date) }))) : days }
}

export interface Tally {
  label: string
  right: number
  tries: number
}

/**
 * Which ear tally an answer counts in, and under what label: a degree named over a drone (the drill or a degree
 * card, item '5 in G') or an interval named (item 'm3 up'); null for anything else.
 */
export function earLabel(a: Attempt): { set: 'degrees' | 'intervals'; label: string } | null {
  if (/^(ear|review)-degree-name$/.test(a.exercise))
    return { set: 'degrees', label: a.item.split(' in ')[0]! }
  if (a.exercise === 'ear-interval-name') return { set: 'intervals', label: a.item.split(' ')[0]! }
  return null
}

/** Right and tried per label of one set, in `order`; labels never tried are left out. */
function tally(xs: Attempt[], set: 'degrees' | 'intervals', order: readonly string[]): Tally[] {
  const by = new Map(order.map((l) => [l, { label: l, right: 0, tries: 0 }]))
  for (const a of xs.filter(graded)) {
    const e = earLabel(a)
    const t = e?.set === set && by.get(e.label)
    if (!t) continue
    t.tries++
    if (a.result === 'pass') t.right++
  }
  return [...by.values()].filter((t) => t.tries)
}

/** Naming by ear, by degree in chromatic order and by interval in size order (see `earLabel`). */
export function earAccuracy(attempts: Attempt[]): { degrees: Tally[]; intervals: Tally[] } {
  return {
    degrees: tally(
      attempts,
      'degrees',
      // The blues set asks for the b5, the chromatic one for the #4.
      CHROMATIC.flatMap((d) => (d === '#4' ? [d, 'b5'] : [d])),
    ),
    intervals: tally(
      attempts,
      'intervals',
      INTERVALS.map((i) => i.short),
    ),
  }
}

/**
 * Exercises whose `ms` is a signed offset from the grid (− early, + late): groove reps, solo takes and the units' own
 * drills, the median of their notes. Call and response saves an unsigned mean, and Find the note a reaction time.
 */
export const TIMING = /^(rhythm|solo|unit)-/

/** The timed tries per Monday week, the last `weeks` weeks to the one holding `today`, oldest first. */
export function timingAttempts(
  attempts: Attempt[],
  weeks: number,
  today: string,
): { week: string; attempts: Attempt[] }[] {
  const out = calendarGrid(today, weeks).map((w) => ({ week: w[0]!, attempts: [] as Attempt[] }))
  const first = dayNumber(out[0]!.week)
  for (const a of attempts.filter((a) => a.ms !== undefined && TIMING.test(a.exercise)).sort(byTime))
    out[Math.floor((dayNumber(localDate(a.time)) - first) / 7)]?.attempts.push(a)
  return out
}

/** Timing offsets per Monday week, the last `weeks` weeks to the one holding `today`, oldest first. */
export function timingByWeek(
  attempts: Attempt[],
  weeks: number,
  today: string,
): { week: string; ms: number[] }[] {
  return timingAttempts(attempts, weeks, today).map((w) => ({
    week: w.week,
    ms: w.attempts.map((a) => a.ms!),
  }))
}

/**
 * Offsets counted in `step`-ms bins out to ±`edge`, early to late, with one bin each side for anything beyond. A
 * bin holds its outer edge (−30 and 30 fall in the bins inside ±30, as the on-time zone counts them); 0 is late.
 */
export function histogram(ms: number[], step = 10, edge = 60): number[] {
  const side = edge / step + 1
  const out = Array<number>(2 * side).fill(0)
  for (const x of ms) {
    const k = Math.min(side, Math.max(1, Math.ceil(Math.abs(x) / step)))
    out[x < 0 ? side - k : side + k - 1]!++
  }
  return out
}

/** What minutes are filed under: the areas, and what the course adds that no area scores. */
export type MinuteRow = Area | 'scales' | 'reading' | 'lessons' | 'other'
const BLOCK_AREA: Partial<Record<string, MinuteRow>> = {
  groove: 'groove',
  climb: 'triads',
  box: 'triads',
  notes: 'notes',
  ear: 'ear',
  solo: 'soloing',
  read: 'reading',
  lesson: 'lessons',
}
/** The neck units, which take turns in one block (`unit`). */
const UNIT_AREA: Partial<Record<UnitId, MinuteRow>> = {
  '1.1': 'notes',
  '1.2': 'triads',
  '1.3': 'scales',
  '1.7': 'reading',
  '2.1': 'scales',
  '2.3': 'soloing',
  '2.4': 'soloing',
  '2.5': 'soloing',
}

/** Minutes played per area, from the sessions' blocks; tune, review, create and reflect are `other`. */
export function minutesByArea(sessions: PracticeSession[]): Record<MinuteRow, number> {
  const out = Object.fromEntries(
    [...AREAS.map((a) => a.id), 'scales', 'reading', 'lessons', 'other'].map((k) => [k, 0]),
  ) as Record<MinuteRow, number>
  for (const s of sessions)
    for (const b of s.blocks) {
      // The Vocabulary block is the lick of the day; in the re-entry check it is the Sing-match.
      const vocab = s.kind === 'check' ? 'audiation' : 'soloing'
      const row = b.id === 'vocab' ? vocab : ((b.unit && UNIT_AREA[b.unit]) ?? BLOCK_AREA[b.id])
      out[row ?? 'other'] += b.seconds / 60
    }
  return out
}

export interface HeatCell {
  right: number
  tries: number
  medianMs?: number
}

/**
 * The fretHeat cell a find lands on, 'string:fret', or null when it is not a find on a named string (see fretHeat).
 */
export function cellOf(a: Attempt): string | null {
  if (a.exercise !== 'notes-find') return null
  if (!CELLS.has(a.item)) CELLS.set(a.item, placeOf(a.item))
  return CELLS.get(a.item)!
}
/** Each item's cell, kept: a year holds a thousand finds of the same hundred items. */
const CELLS = new Map<string, string | null>()
function placeOf(item: string) {
  const m = /^(\S+) on string (\d)$/.exec(item)
  if (!m) return null
  const string = Number(m[2])
  const frets = positions([{ note: m[1]!, degree: '1' }])
    .filter((p) => p.string === string)
    .map((p) => p.fret)
  return frets.length ? `${string}:${Math.min(...frets)}` : null
}

/**
 * Find the note per position, keyed 'string:fret' (absolute frets), in neck order (string 1 to 6, each from the nut
 * up): its tries, passes and median time of the mic-timed finds. Fret-note review cards save as Find the note too.
 * The item names the note and string only
 * ('C on string 5'); 'anywhere' prompts name no string and are left out.
 * shortcut: assumes standard tuning, no capo and the lowest fret (open, not 12th), as the item keeps neither;
 * save the fret with the attempt if other tunings or capo practice should show on the map.
 */
export function fretHeat(attempts: Attempt[]): Map<string, HeatCell> {
  const cells = new Map<string, { right: number; tries: number; ms: number[] }>()
  for (const a of attempts) {
    const key = graded(a) && cellOf(a)
    if (!key) continue
    const c = cells.get(key) ?? { right: 0, tries: 0, ms: [] }
    c.tries++
    if (a.result === 'pass') c.right++
    if (a.result === 'pass' && a.ms !== undefined) c.ms.push(a.ms)
    cells.set(key, c)
  }
  const order = (k: string) => k.split(':').reduce((n, x) => 100 * n + Number(x), 0) // '5:3' → 503
  return new Map(
    [...cells]
      .sort(([a], [b]) => order(a) - order(b))
      .map(([k, { right, tries, ms }]) => [
        k,
        { right, tries, ...(ms.length > 0 && { medianMs: median(ms) }) },
      ]),
  )
}

/** A position is known once 4 of 5 finds or better are right, with 2 right at least. */
export const known = (c: HeatCell) => c.right >= 2 && c.right >= 0.8 * c.tries

/**
 * The heat map in numbers: positions tried and known, the median of their median times, and the strings known at
 * every position fretHeat places (frets 0 to 11).
 */
export function heatSummary(heat: Map<string, HeatCell>) {
  const cells = [...heat]
  const times = cells.flatMap(([, c]) => (c.medianMs === undefined ? [] : [c.medianMs]))
  const strings = [1, 2, 3, 4, 5, 6].filter((s) =>
    Array.from({ length: 12 }, (_, f) => heat.get(`${s}:${f}`)).every((c) => c && known(c)),
  )
  return {
    tried: cells.length,
    known: cells.filter(([, c]) => known(c)).length,
    medianMs: times.length ? median(times) : null,
    strings: strings.length,
  }
}

/** Each drill's first and latest take (null while it has one), the drill played most recently first. */
export function beforeAfter<T extends { exercise: string; time: number }>(takes: T[]) {
  const by = new Map<string, T[]>()
  for (const t of [...takes].sort((a, b) => a.time - b.time))
    by.set(t.exercise, [...(by.get(t.exercise) ?? []), t])
  return [...by]
    .map(([exercise, ts]) => ({ exercise, first: ts[0]!, latest: ts.length > 1 ? ts.at(-1)! : null }))
    .sort((a, b) => (b.latest ?? b.first).time - (a.latest ?? a.first).time)
}
