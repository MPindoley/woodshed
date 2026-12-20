// The journal's grouping and wording: sessions by week, what each block saved, takes by drill.
import type { BackingConfig } from '../../audio/player'
import { median } from '../../audio/timing'
import type { Attempt, PracticeSession, TakeRecording } from '../../data/db'
import { addDays, localDate, weekday } from '../../practice/calendar'
import { CARDS } from '../../practice/cards'
import { stageOf, type StageId } from '../../practice/curriculum'
import { graded } from '../../practice/progress'
import { reentryRoutine } from '../../practice/reentry'

export const mondayOf = (date: string) => addDays(date, -weekday(date))

/** Saved-exercise prefixes and their drill names, the most specific first. */
const NAMES: readonly (readonly [string, string])[] = [
  ['ear-sing-play', 'Sing to fret'],
  ['rhythm-motion', 'Constant motion'],
  ['rhythm-gap', 'Gap click'],
  ['notes-find', 'Find the note'],
  ['triads-climb', 'Climb the key'],
  ['triads-find', 'Find triads'],
  ['triads-progression', 'Triad progressions'],
  ['scales-box', 'Pentatonic box'],
  ['review-formula', 'Chord formulas'],
  ['review-progression', 'Progression cards'],
  ['review-degree', 'Degree cards'],
  ['ear-degree', 'Drone degrees'],
  ['ear-interval', 'Intervals'],
  ['ear-call', 'Call and response'],
  ['ear-progression', 'Progressions by ear'],
  ['create', 'Create'],
]
const STEPS: Record<string, string> = { name: 'named', sing: 'sung', play: 'played' }

/** A saved exercise in words: 'ear-degree-sing' → 'Drone degrees, sung', 'solo-space' → 'Solo: Space'. */
export function drillName(exercise: string) {
  const card = CARDS.find((c) => `solo-${c.id}` === exercise)
  if (card) return `Solo: ${card.title}`
  const stage = /^capstone-([2-7])$/.exec(exercise)?.[1]
  if (stage) return `Capstone ${stage}: ${stageOf(Number(stage) as StageId).capstone.title}`
  const [prefix, name] = NAMES.find(([p]) => exercise.startsWith(p)) ?? [exercise, exercise]
  const step = STEPS[exercise.slice(prefix.length + 1)]
  return step ? `${name}, ${step}` : name
}

/** Map.groupBy, which the ES2023 lib lacks. */
function groupBy<T>(xs: T[], key: (x: T) => string) {
  const out = new Map<string, T[]>()
  for (const x of xs) out.set(key(x), [...(out.get(key(x)) ?? []), x])
  return out
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`

/**
 * One drill's saved tries in a line: 'Gap click: 3 of 4 clean · 64 bpm'. An unsure try the mic couldn't time is
 * "not sure", never a miss.
 */
export function drillLine(exercise: string, tries: Attempt[]) {
  const counted = tries.filter(graded)
  const right = counted.filter((a) => a.result === 'pass').length
  const unsure = tries.length - counted.length
  const word = exercise.startsWith('rhythm-')
    ? 'clean'
    : /^(solo|capstone)-/.test(exercise)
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
  return [`${drillName(exercise)}: ${parts.join(', ')}`, ...extra].join(' · ')
}

/** Which blocks save which exercises, in order of preference (fret cards are Review's, unless the check ran Find the note). */
const SAVED_IN: readonly (readonly [string, readonly string[]])[] = [
  ['rhythm-', ['groove']],
  ['notes-find', ['notes', 'review']],
  ['review-', ['review']],
  ['triads-', ['climb']],
  ['scales-box', ['box', 'climb']],
  ['ear-call', ['vocab']],
  ['ear-progression', ['ear', 'solo']],
  ['ear-', ['ear']],
  ['solo-', ['solo']],
  ['capstone-', ['solo']],
  ['create', ['create']],
]
const TITLES: Record<string, string> = {
  tune: 'Tune',
  groove: 'Groove',
  notes: 'Find the note',
  review: 'Review',
  climb: 'Fretboard map',
  box: 'Pentatonic box',
  ear: 'Ear and voice',
  vocab: 'Vocabulary',
  solo: 'Application',
  create: 'Create',
  reflect: 'Reflect',
  other: 'Other drills',
}

export interface BlockRow {
  id: string
  title: string
  /** How long it ran; undefined for a block stopped before it ended. */
  seconds?: number
  lines: string[]
}

/**
 * A session's blocks as played, each with a line per drill it saved (from the session's attempts). A block
 * stopped before it ended still shows what it saved; drills no block saves come last.
 */
export function sessionBlocks(s: PracticeSession, attempts: Attempt[]): BlockRow[] {
  const titles =
    s.kind === 'check'
      ? { ...TITLES, ...Object.fromEntries(reentryRoutine(s.date).blocks.map((b) => [b.id, b.title])) }
      : TITLES
  const rows: BlockRow[] = s.blocks.map((b) => ({ ...b, title: titles[b.id] ?? b.id, lines: [] }))
  const byExercise = groupBy(
    [...attempts].sort((a, b) => a.time - b.time),
    (a) => a.exercise,
  )
  for (const [exercise, tries] of byExercise) {
    const wants = SAVED_IN.find(([p]) => exercise.startsWith(p))?.[1] ?? ['other']
    const id = wants.find((w) => rows.some((r) => r.id === w)) ?? wants[0]!
    let row = rows.find((r) => r.id === id)
    if (!row) rows.push((row = { id, title: titles[id]!, lines: [] }))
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
  const mondays = [...new Set([mondayOf(today), ...days.map(mondayOf)])].sort().reverse()
  return mondays.map((monday) => ({ monday, sessions: sessions.filter((s) => mondayOf(s.date) === monday) }))
}

/** Saved takes by drill: the drill with the latest take first, each drill's newest take first. */
export function takesByDrill(takes: TakeRecording[]) {
  const sorted = [...takes].sort((a, b) => b.time - a.time)
  return [...groupBy(sorted, (t) => t.exercise)].map(([exercise, mine]) => ({
    exercise,
    name: drillName(exercise),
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
