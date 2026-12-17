import { median, summarize } from '../audio/timing'
import type { Attempt } from '../data/db'
import type { HintLevel } from '../ui/settings'
import { localDate } from './calendar'

type Graded = Pick<Attempt, 'result' | 'ms' | 'bpm' | 'time' | 'hint'>

/** An unsure groove rep counts (as unclean) only when it was timed; an untimed one says nothing. */
const counts = (a: Graded) => a.result !== 'unsure' || a.ms !== undefined

/** Passes over graded tries; null when nothing was graded. */
export function accuracy(attempts: Graded[]) {
  const graded = attempts.filter(counts)
  return graded.length ? graded.filter((a) => a.result === 'pass').length / graded.length : null
}

const FLOOR = 40

/**
 * The tempo ladder after these reps: +4 bpm after 3 clean reps, −8 after 2 unclean reps in a row. A rep at
 * another tempo means the player moved it by hand; the ladder follows from there.
 */
export function ladder(start: number, reps: Graded[]) {
  let bpm = start
  let run = 0 // clean reps in a row (> 0) or unclean ones (< 0)
  for (const r of reps.filter(counts)) {
    if (r.bpm !== undefined && r.bpm !== bpm) {
      bpm = r.bpm
      run = 0
    }
    run = r.result === 'pass' ? Math.max(run, 0) + 1 : Math.min(run, 0) - 1
    if (run === 3) bpm += 4
    if (run === -2) bpm = Math.max(FLOOR, bpm - 8)
    if (run === 3 || run === -2) run = 0
  }
  return bpm
}

/**
 * Where a drill starts today: 60% of the target the first time, else where the last session's ladder ended,
 * 8 bpm under it when that session was under 80%.
 */
export function startTempo(attempts: Graded[], target: number) {
  const timed = attempts.filter((a) => a.bpm !== undefined).sort((a, b) => a.time - b.time)
  if (!timed.length) return Math.round(target * 0.6)
  const day = localDate(timed.at(-1)!.time)
  const last = timed.filter((a) => localDate(a.time) === day)
  const bpm = ladder(last[0]!.bpm!, last)
  return (accuracy(last) ?? 1) < 0.8 ? Math.max(FLOOR, bpm - 8) : bpm
}

const LEVELS: HintLevel[] = ['full', 'dots', 'ghost', 'hidden']

/**
 * The neck's hint level for the next try: one level barer once the last 20 at this level are 90% right, one
 * back when the last 10 fall under 70%. Only the run at the current level counts, so a step back holds.
 */
export function hintFor(attempts: Graded[]): HintLevel {
  const hinted = attempts.filter((a) => a.hint && a.result !== 'unsure')
  const level = hinted.at(-1)?.hint ?? 'full'
  const i = LEVELS.indexOf(level)
  const from = hinted.findLastIndex((a) => a.hint !== level) + 1
  const run = hinted.slice(from)
  const right = (xs: Graded[]) => xs.filter((a) => a.result === 'pass').length / xs.length
  if (run.length >= 20 && right(run.slice(-20)) >= 0.9) return LEVELS[Math.min(i + 1, 3)]!
  if (run.length >= 10 && right(run.slice(-10)) < 0.7) return LEVELS[Math.max(i - 1, 0)]!
  return level
}

/** Bars in one groove rep. */
export const REP_BARS = 8

/**
 * One groove rep from its hits' offsets (ms): clean, a pass, when 80% land within ±30 ms; unsure otherwise
 * and without calibration (the mic can pass a rep, never fail it). Null under 8 hits: nothing to judge.
 */
export function grooveRep(offsets: number[], calibrated: boolean): Pick<Attempt, 'result' | 'ms'> | null {
  if (offsets.length < 8) return null
  if (!calibrated) return { result: 'unsure' }
  const clean = summarize(offsets).onTime >= 0.8 * offsets.length
  return { result: clean ? 'pass' : 'unsure', ms: Math.round(median(offsets)) }
}
