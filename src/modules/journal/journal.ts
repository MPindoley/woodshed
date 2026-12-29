// The journal's grouping and wording: sessions by week, what each block saved, takes by drill.
import type { BackingConfig } from '../../audio/player'
import { median } from '../../audio/timing'
import type { Attempt, PracticeSession, TakeRecording } from '../../data/db'
import { localDate, mondayOf } from '../../practice/calendar'
import { checkExercise, unitExercise, UNITS, unitOf, type UnitId } from '../../practice/course'
import { drillName } from '../../practice/drills'
import { graded } from '../../practice/progress'
import { reentryRoutine } from '../../practice/reentry'

/** Map.groupBy, which the ES2023 lib lacks. */
export function groupBy<T, K>(xs: T[], key: (x: T) => K) {
  const out = new Map<K, T[]>()
  for (const x of xs) {
    const k = key(x)
    const list = out.get(k)
    if (list) list.push(x)
    else out.set(k, [x])
  }
  return out
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

/**
 * One drill's saved tries in a line: 'Gap click: 3 of 4 clean · 64 bpm'. An unsure try the mic couldn't time is
 * "not sure", never a miss. A lesson's question and a unit's check say how they went, with no count.
 */
export function drillLine(exercise: string, tries: Attempt[]) {
  const name = drillName(exercise, tries.at(-1)?.item)
  const once = /^(lesson|check)-/.exec(exercise)?.[1]
  if (once) {
    const yes = once === 'lesson' ? 'knew it' : 'passed'
    return `${name}: ${tries.some((a) => a.result === 'pass') ? yes : 'not yet'}`
  }
  const counted = tries.filter(graded)
  const right = counted.filter((a) => a.result === 'pass').length
  const unsure = tries.length - counted.length
  const word = /^(rhythm|unit)-/.test(exercise)
    ? 'clean'
    : /^(solo|capstone|comp)-/.test(exercise)
      ? 'passed'
      : 'right'
  const parts = [
    ...(counted.length ? [`${right} of ${counted.length} ${word}`] : []),
    ...(unsure ? [`${unsure} not sure`] : []),
  ]
  const bpms = tries.flatMap((a) => (a.bpm ? [a.bpm] : []))
  const [lo, hi] = [Math.min(...bpms), Math.max(...bpms)]
  const times = tries.flatMap((a) => (a.result === 'pass' && a.ms !== undefined ? [a.ms] : []))
  const extra = [
    ...(bpms.length ? [lo === hi ? `${hi} bpm` : `${lo}–${hi} bpm`] : []),
    ...(exercise === 'notes-find' && times.length ? [`median ${seconds(median(times))}`] : []),
  ]
  return [`${name}: ${parts.join(', ')}`, ...extra].join(' · ')
}

/** Which blocks save which exercises, in order of preference (fret cards are Review's, unless the check ran Find the note). */
const SAVED_IN: readonly (readonly [RegExp, readonly string[]])[] = [
  [/^rhythm-/, ['groove']],
  [/^notes-find/, ['notes', 'review']],
  [/^review-/, ['review']],
  [/^triads-/, ['climb']],
  [/^scales-box/, ['box', 'climb']],
  [/^ear-progression/, ['ear', 'solo']],
  [/^ear-/, ['ear']],
  // The lick of the day: its steps and technique in Vocabulary, then in the solo take and in Create.
  [/^lick-.+-solo$/, ['solo']],
  [/^lick-.+-variation$/, ['create']],
  [/^(lick|tech)-/, ['vocab']],
  [/^(solo|capstone)-/, ['solo']],
  [/^create/, ['create']],
  [/^lesson-/, ['lesson']],
]
/** The units whose drill is one of the app's own, by the exercises it saves: they go to that unit's block first. */
const UNIT_DRILLS: readonly (readonly [RegExp, UnitId])[] = [
  [/^notes-find/, '1.1'],
  [/^triads-/, '1.2'],
  [/^solo-mix/, '2.3'],
  [/^tech-/, '2.4'],
  [/^solo-aab/, '2.5'],
]
const TITLES: Record<string, string> = {
  tune: 'Tune',
  lesson: 'Lesson',
  groove: 'Groove',
  notes: 'Find the note',
  review: 'Review',
  climb: 'Fretboard map',
  box: 'Pentatonic box',
  ear: 'Ear and voice',
  read: 'Reading',
  vocab: 'Vocabulary',
  solo: 'Application',
  create: 'Create',
  reflect: 'Reflect',
  other: 'Other drills',
}

export interface BlockRow {
  id: string
  title: string
  /** The course unit it worked on. */
  unit?: UnitId
  /** How long it ran; undefined for a block stopped before it ended. */
  seconds?: number
  lines: string[]
}

/**
 * A session's blocks as played, each with a line per drill it saved (from the session's attempts), a course block
 * under its unit's title. A block stopped before it ended still shows what it saved; drills no block saves come last.
 */
export function sessionBlocks(s: PracticeSession, attempts: Attempt[]): BlockRow[] {
  const titles =
    s.kind === 'check'
      ? { ...TITLES, ...Object.fromEntries(reentryRoutine(s.date).blocks.map((b) => [b.id, b.title])) }
      : TITLES
  const rows: BlockRow[] = s.blocks.map((b) => ({
    ...b,
    title: b.unit ? unitOf(b.unit).title : (titles[b.id] ?? b.id),
    lines: [],
  }))
  const byExercise = groupBy(
    [...attempts].sort((a, b) => a.time - b.time),
    (a) => a.exercise,
  )
  // Call and response was the Vocabulary block until Phase 7 (2026-12-23), and the check's Sing-match still is.
  const calls = s.kind === 'check' || s.date < '2026-12-23'
  for (const [exercise, tries] of byExercise) {
    // What a unit's drill or check saved is its block's.
    const own = UNITS.find((u) => [unitExercise(u.id), checkExercise(u.id)].includes(exercise))
    const unit = own?.id ?? UNIT_DRILLS.find(([p]) => p.test(exercise))?.[1]
    const wants =
      calls && exercise.startsWith('ear-call')
        ? ['vocab']
        : own
          ? [own.block]
          : (SAVED_IN.find(([p]) => p.test(exercise))?.[1] ?? ['other'])
    const id = wants.find((w) => rows.some((r) => r.id === w)) ?? wants[0]!
    let row = (unit && rows.find((r) => r.unit === unit)) || rows.find((r) => r.id === id)
    if (!row) rows.push((row = { id, title: own?.title ?? titles[id]!, lines: [] }))
    row.lines.push(drillLine(exercise, tries))
  }
  return rows.sort((a, b) => Number(a.id === 'other') - Number(b.id === 'other'))
}

/**
 * The journal's weeks, newest first: every Monday–Sunday week with a session, an attempt or a take, and this
 * week (for its focus) once anything is saved. Each holds its sessions, newest first; a session that saved
 * nothing (started and ended at once) is left out.
 */
export function journalWeeks(
  data: { sessions: PracticeSession[]; attempts: Attempt[]; takes: TakeRecording[] },
  today: string,
) {
  const used = new Set([...data.attempts, ...data.takes].map((a) => a.session))
  const sessions = data.sessions
    .filter((s) => s.blocks.length || used.has(s.id))
    .sort((a, b) => b.started - a.started)
  const days = [
    ...sessions.map((s) => s.date),
    ...[...data.attempts, ...data.takes].map((a) => localDate(a.time)),
  ]
  if (!days.length) return []
  const mondays = [...new Set([today, ...new Set(days)].map(mondayOf))].sort().reverse()
  const byWeek = groupBy(sessions, (s) => mondayOf(s.date))
  return mondays.map((monday) => ({ monday, sessions: byWeek.get(monday) ?? [] }))
}

/** Saved takes by drill: the drill with the latest take first, each drill's newest take first. */
export function takesByDrill(takes: TakeRecording[]) {
  const sorted = [...takes].sort((a, b) => b.time - a.time)
  return [...groupBy(sorted, (t) => t.exercise)].map(([exercise, mine]) => ({
    exercise,
    name: drillName(exercise, mine[0]!.summary),
    takes: mine,
  }))
}

/**
 * How to play a saved take back: with its band from its first bar when the take holds one (a Solo or Create take),
 * otherwise the audio alone from its start.
 */
export function listenPlan(take: unknown): {
  latency: number
  band?: BackingConfig
  from?: { index: number; time: number }
} {
  const t = (take ?? {}) as {
    latency?: unknown
    band?: BackingConfig
    take?: { bars?: { index: number; time: number }[] }
  }
  const latency = typeof t.latency === 'number' ? t.latency : 0
  const bar = t.take?.bars?.[0]
  if (!t.band?.bars?.length || !bar) return { latency }
  return { latency, band: t.band, from: { index: bar.index, time: bar.time } }
}
