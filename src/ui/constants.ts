import { Note } from 'tonal'
import { degreeToInterval } from '../theory/intervals'
import type { Degree } from '../theory/types'
import { music } from './music'

export const ROOTS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const
export type Root = (typeof ROOTS)[number]

/**
 * A root as players write it for this chord or scale: C# minor, not Db minor (with its Fb and Cb). The spelling with
 * the fewest accidentals wins; a tie goes to the sharp for minor-type formulas and to the flat for the rest.
 */
export function rootFor(root: Root, formula: readonly Degree[]): string {
  if (!root.endsWith('b')) return root
  const sharp = Note.enharmonic(root)
  const signs = (r: string) =>
    formula.reduce((sum, d) => sum + Note.get(Note.transpose(r, degreeToInterval(d))).acc.length, 0)
  const minor = formula.includes('b3') && !formula.includes('3')
  return signs(sharp) - signs(root) < (minor ? 1 : 0) ? sharp : root
}

/** The twelve roots for a Select, named for the chord or scale on show. The value stays put when the name changes. */
export const rootOptions = (formula: readonly Degree[]) =>
  ROOTS.map((r) => [r, music(rootFor(r, formula))] as const)

/** Standard-tuning string names, string 1 is high e. */
export const STRING_NAME: Record<number, string> = { 1: 'e', 2: 'B', 3: 'G', 4: 'D', 5: 'A', 6: 'E' }
