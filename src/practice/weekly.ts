import { Note } from 'tonal'
import type { Attempt, PracticeSession } from '../data/db'
import { TECH } from '../modules/technique/drills'
import { LICKS } from '../theory/lick-catalog'
import { accuracy } from './adaptive'
import { addDays, localDate } from './calendar'
import { CARDS } from './cards'
import { checkExercise, unitExercise, UNITS } from './course'
import { drillName } from './drills'
import { TEMPO_TARGETS, graded } from './progress'
import type { Lean } from './routine'

/** One line of the review, e.g. 'Drone degrees: 72% → 85%'; `exercise` is the drill's saved-exercise prefix. */
export interface Line {
  exercise: string
  text: string
}

interface Drill {
  /** Saved exercises starting with this belong to the drill. */
  prefix: string
  lean?: Lean
  /** An item's short name, e.g. '5 in G' → '5'; with `focus`, the suggestion names the weakest items. */
  label?: (item: string) => string
  focus?: (weakest: string) => string
}

const degrees = { label: (i: string) => i.split(' in ')[0]!, focus: (w: string) => `Degrees ${w} by ear` }
const DRILLS: Drill[] = [
  { prefix: 'rhythm-motion', lean: 'motion' },
  { prefix: 'rhythm-gap', lean: 'gap' },
  { prefix: 'ear-degree', lean: 'degrees', ...degrees },
  { prefix: 'review-degree', lean: 'degrees', ...degrees },
  {
    prefix: 'ear-interval',
    lean: 'intervals',
    label: (i) => i.split(' ')[0]!,
    focus: (w) => `Intervals ${w} by ear`,
  },
  { prefix: 'ear-quality' },
  { prefix: 'ear-sing-play', lean: 'sing' },
  { prefix: 'ear-call', lean: 'call' },
  { prefix: 'ear-progression' },
  // Bb and A# are one place on the neck: counted together, under the sharp.
  {
    prefix: 'notes-find',
    label: (i) => i.replace(/^[A-G]b/, (n) => Note.enharmonic(n)),
    focus: (w) => `Find ${w}`,
  },
  { prefix: 'triads-climb' },
  { prefix: 'triads-find' },
  { prefix: 'triads-progression' },
  { prefix: 'scales-box' },
  { prefix: 'review-formula' },
  { prefix: 'review-progression' },
  { prefix: 'review-signature' },
  // The units' own drills. A lesson's question and a check are no drill: neither is ever stuck.
  ...UNITS.map((u) => ({ prefix: unitExercise(u.id) })),
  ...CARDS.map((c) => ({ prefix: `solo-${c.id}` })),
  ...Object.keys(TECH).map((id) => ({ prefix: `tech-${id}` })),
  // Every step of a lick together (its tempo ladder is `lick-<id>-` too).
  ...LICKS.map((l) => ({ prefix: `lick-${l.id}-` })),
]

const pct = (x: number) => `${Math.round(100 * x)}%`
/** The best clean tempo, or 0. */
const best = (xs: Attempt[]) =>
  Math.max(0, ...xs.filter((a) => a.result === 'pass' && a.bpm).map((a) => a.bpm!))

/** The drill's items under 80% this week, weakest first, at most 2, joined: 'b3 and 6'. */
function weakest(d: Drill, xs: Attempt[]) {
  const by = new Map<string, Attempt[]>()
  for (const a of xs.filter(graded)) by.set(d.label!(a.item), [...(by.get(d.label!(a.item)) ?? []), a])
  return [...by]
    .map(([label, tries]) => ({ label, right: accuracy(tries)! }))
    .filter((x) => x.right < 0.8)
    .sort((a, b) => a.right - b.right)
    .slice(0, 2)
    .map((x) => x.label)
    .join(' and ')
}

/**
 * The Monday–Sunday week from `monday`: days played, minutes, what improved on the week before (accuracy up 10
 * points or more over 5+ tries each week, or a better clean tempo; the course units passed come first) and what is
 * stuck (under 80% over 10+ tries, or the same clean tempo as last week, under the target), at most 3 each. The suggested focus comes from the
 * most stuck drill, with the rotating drill Today can lean toward when there is one.
 */
export function weekReview(
  attempts: Attempt[],
  sessions: PracticeSession[],
  monday: string,
): {
  days: number
  minutes: number
  improved: Line[]
  stuck: Line[]
  suggested: { text: string; lean?: Lean } | null
} {
  const next = addDays(monday, 7)
  const between = (from: string, to: string) =>
    attempts.filter((a) => localDate(a.time) >= from && localDate(a.time) < to)
  const week = between(monday, next)
  const before = between(addDays(monday, -7), monday)
  const played = sessions.filter((s) => s.date >= monday && s.date < next && s.blocks.length)
  const days = new Set([...week.map((a) => localDate(a.time)), ...played.map((s) => s.date)]).size
  const minutes = Math.round(played.flatMap((s) => s.blocks).reduce((t, b) => t + b.seconds, 0) / 60)

  const improved: (Line & { by: number })[] = []
  const stuck: (Line & { by: number; focus: string; lean?: Lean })[] = []
  // Each song he comped is a drill of its own: two songs' tempos say nothing about each other.
  const songs = new Set(week.map((a) => a.exercise).filter((e) => e.startsWith('comp-')))
  for (const d of [...DRILLS, ...[...songs].map((prefix): Drill => ({ prefix }))]) {
    const now = week.filter((a) => a.exercise.startsWith(d.prefix))
    const then = before.filter((a) => a.exercise.startsWith(d.prefix))
    const [n, m] = [now.filter(graded).length, then.filter(graded).length]
    const [acc, was] = [accuracy(now), accuracy(then)]
    const [bpm, wasBpm] = [best(now), best(then)]
    const target = TEMPO_TARGETS[d.prefix]
    const line = (text: string) => ({ exercise: d.prefix, text })
    const name = drillName(d.prefix, now.at(-1)?.item)
    if (acc !== null && was !== null && n >= 5 && m >= 5 && acc - was >= 0.1)
      improved.push({ ...line(`${name}: ${pct(was)} → ${pct(acc)}`), by: 100 * (acc - was) })
    else if (bpm && wasBpm && bpm > wasBpm)
      improved.push({ ...line(`${name}: ${wasBpm} → ${bpm} bpm`), by: bpm - wasBpm })
    else if (acc !== null && n >= 10 && acc < 0.8) {
      const weak = d.label && d.focus && weakest(d, now)
      const focus = weak ? d.focus!(weak) : name
      stuck.push({ ...line(`${name}: ${pct(acc)} over ${n} tries`), by: acc, focus, lean: d.lean })
    } else if (target && bpm && bpm === wasBpm && bpm < target) {
      const focus = `${name}: clean reps at ${bpm} bpm`
      stuck.push({ ...line(`${name}: holding at ${bpm} bpm for 2 weeks`), by: 1, focus, lean: d.lean })
    }
  }
  const units = UNITS.map((u) => ({ exercise: checkExercise(u.id), text: `Passed: ${u.title}` })).filter(
    (l) => week.some((a) => a.exercise === l.exercise && a.result === 'pass'),
  )
  improved.sort((a, b) => b.by - a.by)
  stuck.sort((a, b) => a.by - b.by)
  const top = stuck[0]
  return {
    days,
    minutes,
    improved: [...units, ...improved].slice(0, 3).map(({ exercise, text }) => ({ exercise, text })),
    stuck: stuck.slice(0, 3).map(({ exercise, text }) => ({ exercise, text })),
    suggested: top ? { text: top.focus, ...(top.lean && { lean: top.lean }) } : null,
  }
}
