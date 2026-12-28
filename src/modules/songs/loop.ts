import { playOrder, type SongBar } from '../../theory/song'

/** Written bars: from, and to (not included). */
export type Loop = readonly [number, number]

/**
 * A loop's bars in playing order. A repeat inside it is played with its endings; where the loop cuts one (a first ending
 * without the second), every bar is played once, straight through.
 */
export function loopOrder(bars: readonly SongBar[], [from, to]: Loop): number[] {
  const played = playOrder(bars.slice(from, to)).map((i) => i + from)
  const straight = Array.from({ length: to - from }, (_, i) => from + i)
  return played.at(-1) === to - 1 && straight.every((i) => played.includes(i)) ? played : straight
}

/** The loop between two tapped bars, whichever came first. */
export const pickLoop = (a: number, b: number): Loop => [Math.min(a, b), Math.max(a, b) + 1]

export const barWords = ([from, to]: Loop) => (to - from === 1 ? `bar ${to}` : `bars ${from + 1}–${to}`)

/** Quarter notes in the beat a meter is counted in: a dotted quarter in 6/8, 9/8 and 12/8. */
export const beatOf = ([beats, unit]: SongBar['time']) =>
  unit === 8 && beats > 3 && beats % 3 === 0 ? 1.5 : 1
