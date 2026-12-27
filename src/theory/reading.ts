// Sight-reading lines (units 1.5 and 2.7): a new melody every time, in one key and one place on the neck.
import { placeInWindow } from './caged'
import type { LickNote } from './licks'
import { barHits, drawBars, RHYTHMS, SHUFFLES } from './rhythms'
import { scale } from './scales'

export const READING = {
  /** Quarters, halves and 8ths in first position. */
  first: { keys: ['C', 'G', 'F', 'D'], perBeat: 4, window: [0, 4], rhythms: RHYTHMS.slice(0, 2) },
  /** Shuffle 8ths in fifth position. */
  fifth: { keys: ['C', 'F', 'G', 'A'], perBeat: 3, window: [4, 8], rhythms: [SHUFFLES] },
} as const

export type ReadingLevel = keyof typeof READING

/** How far the next note goes, in scale steps: mostly by step, a 3rd now and then, a 4th or 5th rarely. */
const MOVES = [1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1, -1, 2, 2, -2, -2, 3, -3]

/** `bars` bars to read: a walk through the scale from a chord tone home to the 1, never one pitch twice in a row. */
export function melody(
  level: ReadingLevel,
  tonic: string,
  bars: number,
  random: () => number = Math.random,
): LickNote[] {
  const { perBeat, window, rhythms } = READING[level]
  const bar = 4 * perBeat
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)]!
  const neck = placeInWindow(scale(tonic, 'major'), window[0], window[1]).sort((a, b) => a.midi - b.midi)
  const hits = drawBars(rhythms, bars, random).flatMap((r, b) =>
    barHits(r).map((h) => ({ ...h, at: b * bar + h.at })),
  )
  const near = (i: number, degrees: string[]) =>
    neck
      .map((n, k) => ({ k, d: Math.abs(k - i) }))
      .filter(({ k, d }) => d > 0 && degrees.includes(neck[k]!.degree))
      .sort((a, b) => a.d - b.d)[0]!.k
  let i = near(Math.floor(neck.length * (0.35 + 0.3 * random())), ['1', '3', '5'])
  const path = [i]
  while (path.length < hits.length - 1) {
    // The note before the last is never the 1, which would leave the end an octave to go.
    const last = path.length === hits.length - 2
    const to = MOVES.map((m) => i + m).filter((x) => neck[x] && !(last && neck[x].degree === '1'))
    path.push((i = pick(to)))
  }
  if (hits.length > 1) path.push(near(i, ['1']))
  return hits.map((h, k) => ({ ...neck[path[k]!]!, ...h, tech: [] }))
}
