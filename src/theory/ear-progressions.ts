import type { NumberChord } from './numbers'

const maj = (degree: string): NumberChord => ({ degree, quality: 'maj' })
const min = (degree: string): NumberChord => ({ degree, quality: 'min' })

/** Chords each level adds: 1 4 5, then 6-, then 2- 3-, then the borrowed b7 b6 4-. */
const ADDS = [
  [maj('1'), maj('4'), maj('5')],
  [min('6')],
  [min('2'), min('3')],
  [maj('b7'), maj('b6'), min('4')],
]

export const EAR_LEVELS = ['1 4 5', '+ 6-', '+ 2- 3-', '+ b7 b6 4-'] as const

export const earPool = (level: number) => ADDS.slice(0, level).flat()

/** The number key for each chord of a pool, by place: its own degree while that is free, then 8 and 9 (b6, 4-). */
export const EAR_KEYS = ['1', '4', '5', '6', '2', '3', '7', '8', '9'] as const

export const sameChord = (a: NumberChord, b: NumberChord) => a.degree === b.degree && a.quality === b.quality

/** Four bars from the level's chords: home first, never the same chord twice in a row. */
export function earProgression(level: number, random: () => number = Math.random): NumberChord[] {
  const pool = earPool(level)
  const out = [pool[0]!]
  while (out.length < 4) {
    const choices = pool.filter((c) => !sameChord(c, out.at(-1)!))
    out.push(choices[Math.floor(random() * choices.length)]!)
  }
  return out
}
