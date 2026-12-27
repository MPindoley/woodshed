import { intervalWords } from '../modules/chord-lab/intervalWords'
import type { FretNote } from '../theory/types'
import { music } from '../ui/music'
import type { Cell } from './Fretboard'

/**
 * One place on the neck in words, for a screen reader: the note (as the shape spells it, else `name`), where it is and,
 * when the board shows notes, its degree and whether it is in the shape.
 */
export function cellWords(
  c: Cell,
  name: string,
  notes: FretNote[],
  ghosts: FretNote[] = [],
  capo = 0,
): string {
  const here = (n: Cell) => n.string === c.string && n.fret === c.fret
  const hit = notes.find(here)
  const shown = hit ?? ghosts.find(here)
  return [
    music(shown?.note ?? name),
    `string ${c.string}`,
    c.fret === capo ? 'open' : `fret ${c.fret - capo}`,
    shown && intervalWords(shown.degree),
    notes.length > 0 && (hit ? 'in the shape' : 'not in the shape'),
  ]
    .filter(Boolean)
    .join(', ')
}
