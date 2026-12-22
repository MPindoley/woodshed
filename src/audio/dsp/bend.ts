import { IN_TUNE_CENTS } from '../check'
import type { PitchPoint } from './track'

export interface BendResult {
  /** The top of the bend, in cents above the fretted note. */
  reached: number
  /** The longest time held within ±20¢ of the target. */
  heldMs: number
  /** Where the pitch is at the end of the track, in cents above the fretted note (the live meter). */
  now: number
  /** Held in tune for `BEND_HOLD_MS`: the mic's pass. Not passing is never a fail. */
  pass: boolean
}

export const BEND_HOLD_MS = 300

/** A hop-to-hop gap longer than this breaks a hold. */
const GAP = 0.1

/** Each point's pitch as the median of the 9 around it (about 100 ms): jitter settles, a ramp stays a ramp, and a
 * glitch of up to 4 hops is gone. */
const settle = (track: PitchPoint[]) =>
  track.map((p, i) => {
    const near = track
      .slice(Math.max(0, i - 4), i + 5)
      .map((q) => q.pitch)
      .sort((a, b) => a - b)
    return { t: p.t, pitch: near[near.length >> 1]! }
  })

/**
 * One pick's bend toward `target` semitones (1 = half step, 2 = whole, 3 = step and a half). The fretted note is
 * the lowest pitch the pick settles on: where the bend starts, or where a release lands, so a pre-bend that is
 * released counts too (one that is never released can't be told from a plain note).
 */
export function bendResult(track: PitchPoint[], target: number): BendResult {
  const p = settle(track)
  if (!p.length) return { reached: 0, heldMs: 0, now: 0, pass: false }
  const base = Math.min(...p.map((q) => q.pitch))
  const goal = base + target
  let held = 0
  let from: number | null = null
  let prev = -Infinity
  for (const q of p) {
    const on = Math.abs(q.pitch - goal) * 100 <= IN_TUNE_CENTS
    if (!on || q.t - prev > GAP) from = null
    if (on) held = Math.max(held, q.t - (from ??= q.t))
    prev = q.t
  }
  const heldMs = Math.round(held * 1000)
  return {
    reached: Math.round(100 * (Math.max(...p.map((q) => q.pitch)) - base)),
    heldMs,
    now: Math.round(100 * (p.at(-1)!.pitch - base)),
    pass: heldMs >= BEND_HOLD_MS,
  }
}
