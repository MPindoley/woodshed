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

/**
 * The first bar to come, in playing order, that isn't on the line he is on (`here` says which bars are), and whether
 * the bar at `step` leads straight to it. Null when nothing else comes.
 */
export function comingUp(
  order: readonly number[],
  step: number,
  again: boolean,
  here: (bar: number) => boolean,
) {
  const at = step % order.length
  const rest = [...order.slice(at + 1), ...(again ? order.slice(0, at + 1) : [])]
  const next = rest.findIndex((b) => !here(b))
  return next < 0 ? null : { bar: rest[next]!, leaves: next === 0 }
}

export const barWords = ([from, to]: Loop) => (to - from === 1 ? `bar ${to}` : `bars ${from + 1}–${to}`)

/** Quarter notes in the beat a meter is counted in: a dotted quarter in 3/8, 6/8, 9/8 and 12/8. */
export const beatOf = ([beats, unit]: SongBar['time']) => (unit === 8 && beats % 3 === 0 ? 1.5 : 1)
