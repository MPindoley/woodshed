import { checkStrum, type Expected } from '../../audio/check'

/** A timed run's bars, on the click's audio clock. */
export interface Bars {
  /** The first step's downbeat (after the count-in). */
  t0: number
  /** Seconds a bar. */
  bar: number
  count: number
}

/** A chord played up to this share of a bar ahead of its downbeat counts for the bar it leads into. */
const EARLY = 1 / 8

/**
 * The bar an input at `t` falls in (its time on the click's clock, latency already taken off), or null outside the
 * run. The last bar keeps its whole length.
 */
export function barAt({ t0, bar, count }: Bars, t: number): number | null {
  if (t >= t0 + count * bar) return null
  const i = Math.floor((t - t0) / bar + EARLY)
  return i < 0 ? null : Math.min(i, count - 1)
}

/** Whether a strum's semitone spectrum holds the chord: the Triad Trainer's strum check. */
export const holds = (semis: number[], chord: Expected[]) => checkStrum(semis, [chord]).pass
