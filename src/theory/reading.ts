// Sight-reading lines (units 1.5 and 2.7): a new melody every time, in one key and one place on the neck.
import { placeInWindow } from './caged'
import type { LickNote } from './licks'
import { barHits, drawBars, RHYTHMS, SHUFFLES } from './rhythms'
import { scale } from './scales'

/** `easy`: the lowest pitch of a level's first lines, the notes its lesson shows (the staff, and one under it). */
export const READING = {
  /** Quarters, halves and 8ths in first position. */
  first: { keys: ['C', 'G', 'F', 'D'], perBeat: 4, window: [0, 4], easy: 50, rhythms: RHYTHMS.slice(0, 2) },
  /** Shuffle 8ths in fifth position. */
  fifth: { keys: ['C', 'F', 'G', 'A'], perBeat: 3, window: [4, 8], easy: 59, rhythms: [SHUFFLES] },
} as const

export type ReadingLevel = keyof typeof READING

/** How far the next note goes, in scale steps: mostly by step, a 3rd now and then, a 4th or 5th rarely. */
const MOVES = [1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1, -1, 2, 2, -2, -2, 3, -3]

/** How far, in scale steps, the last note but one may be from the 1 it goes home to. */
const HOME = 3

/**
 * `bars` bars to read: a walk through the scale from a chord tone home to the 1, never one pitch twice in a row.
 * `easy` keeps to the notes the level's lesson shows; without it the whole position is used.
 */
export function melody(
  level: ReadingLevel,
  tonic: string,
  bars: number,
  random: () => number = Math.random,
  easy = false,
): LickNote[] {
  const { perBeat, window, rhythms, easy: lowest } = READING[level]
  const bar = 4 * perBeat
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)]!
  const neck = placeInWindow(scale(tonic, 'major'), window[0], window[1])
    .filter((n) => !easy || n.midi >= lowest)
    .sort((a, b) => a.midi - b.midi)
  const hits = drawBars(rhythms, bars, random).flatMap((r, b) =>
    barHits(r).map((h) => ({ ...h, at: b * bar + h.at })),
  )
  const near = (i: number, degrees: string[]) =>
    neck
      .map((_, k) => ({ k, d: Math.abs(k - i) }))
      .filter(({ k, d }) => d > 0 && degrees.includes(neck[k]!.degree))
      .sort((a, b) => a.d - b.d)[0]!.k
  const ones = neck.flatMap((n, k) => (n.degree === '1' ? k : []))
  let i = near(Math.floor(neck.length * (0.35 + 0.3 * random())), ['1', '3', '5'])
  const path = [i]
  while (path.length < hits.length - 1) {
    // The end is a short way home: the last notes stay near a 1, and the one before it is never the 1 itself.
    const left = hits.length - 1 - path.length
    const steps = (x: number) => Math.min(...ones.map((k) => Math.abs(k - x)))
    const to = MOVES.map((m) => i + m).filter((x) => neck[x] && !(left === 1 && !steps(x)))
    const home = to.filter((x) => steps(x) <= HOME * left)
    path.push((i = pick(home.length ? home : to)))
  }
  if (hits.length > 1) path.push(near(i, ['1']))
  return hits.map((h, k) => ({ ...neck[path[k]!]!, ...h, tech: [] }))
}
