import { ON_TIME_MS } from '../../audio/timing'
import type { CardResult } from '../../practice/cards'
import { barIndex, placeNotes, readout, stepLength, type Take } from '../../practice/take'
import type { NeckOptions } from '../../theory/fretboard'
import { parseNashville, realize } from '../../theory/numbers'
import { STRING_SETS, type StringSet, type TriadQuality } from '../../theory/triads'
import { voiceLead } from '../../theory/voice-leading'
import type { Step } from '../triads/StepDrill'

/** Capstone 2's 16 bars: G C D G voice-led on each string set in turn, the high set first. */
export function voiceLedRun(opts: NeckOptions = {}): Step[] {
  const chords = realize(parseNashville('1 4 5 1'), 'G')
  return (Object.keys(STRING_SETS) as StringSet[]).flatMap((set) => {
    const path = voiceLead(
      chords.map((c) => ({ root: c.root, quality: c.quality as TriadQuality })),
      set,
      undefined,
      opts,
    )
    return chords.map((c, k) => ({ symbol: c.symbol, number: c.number, notes: path[k]! }))
  })
}

/**
 * A take meant to run `bars` bars (a capstone's choruses) that stopped after `played`: the mic can't pass it, as its
 * check only saw the bars played. The player can still grade it.
 */
export function endedEarly(result: CardResult, played: number, bars: number): CardResult {
  return played < bars ? { ...result, pass: false, detail: `${result.detail} (take ended early)` } : result
}

/** Capstones 3 and 6: a pass when 80% of the changes landed on a chord tone. */
export function changesLanded(take: Take): CardResult {
  const { x, y } = readout(take, placeNotes(take)).landed
  return { pass: y > 0 && x >= 0.8 * y, detail: `${x} of ${y} changes landed on a chord tone` }
}

/**
 * Each strum's signed ms from the nearest grid step, for the strums (onsets at or above `gate`) inside the take's
 * bars, a strum up to half a step ahead of the first downbeat included.
 * shortcut: an onset is timed at the end of its analysis hop, up to 11 ms after the attack; keep the attack's own
 * time in the take's frames if this check reads late.
 */
export function strumOffsets(take: Take, gate: number): number[] {
  const first = take.bars[0]
  const last = take.bars.at(-1)
  if (!first || !last) return []
  const { swing } = take.feel
  const from = first.time - stepLength(take, 0) / 2
  return take.frames
    .filter((f) => f.onset && f.rms >= gate && f.t >= from && f.t < last.time + last.length)
    .map(({ t }) => {
      const i = barIndex(take, t)
      const bar = take.bars[i]!
      const step = stepLength(take, i)
      const k = Math.round((t - bar.time) / step)
      const grid = [k - 1, k, k + 1].map((j) => bar.time + j * step + (Math.abs(j) % 2 ? swing * step : 0))
      const g = grid.reduce((a, b) => (Math.abs(b - t) < Math.abs(a - t) ? b : a))
      return (t - g) * 1000
    })
}

/** Before latency is calibrated the mic can't time a take: the player grades it by ear. */
export const BY_EAR: CardResult = {
  pass: false,
  self: true,
  detail: 'Timing is checked once latency is calibrated (Rhythm page): grade this one by ear',
}

/**
 * Capstone 5: a pass when 80% of the strums (at least one a bar) land within ±30 ms. Before latency is calibrated
 * the mic can't time them, so the player grades it by ear.
 */
export function comping(take: Take, gate: number): CardResult {
  if (!take.timed) return BY_EAR
  const ms = strumOffsets(take, gate)
  const on = ms.filter((x) => Math.abs(x) <= ON_TIME_MS).length
  return {
    pass: ms.length >= take.bars.length && on >= 0.8 * ms.length,
    detail: `${on} of ${ms.length} strums within ±${ON_TIME_MS} ms`,
  }
}

/** Capstone 7: the player's own grade, on a take of 16 bars or more. */
export function ownPiece(take: Take): CardResult {
  const n = take.bars.length
  if (n >= 16) return { pass: false, self: true, detail: `${n} bars` }
  return { pass: false, self: true, short: true, detail: `${n} bars: the piece asks for 16 or more` }
}
