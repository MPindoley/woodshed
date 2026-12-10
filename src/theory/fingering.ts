import type { FretNote } from './types'

// shortcut: one finger per fret from the hand position, so barres and stretches get approximate numbers;
// upgrade to a real fingering search when a lesson needs exact fingers.
/**
 * Finger per note: 0 on open strings (or the capo fret), 1–4 one finger per fret from `from` (default: the
 * lowest fretted note), undefined beyond the hand's reach.
 */
export function fingers(notes: Pick<FretNote, 'fret'>[], from?: number, capo = 0): (number | undefined)[] {
  const fretted = notes.map((n) => n.fret).filter((f) => f > capo)
  const base = Math.max(capo + 1, from ?? Math.min(...fretted))
  return notes.map(({ fret }) => {
    if (fret === capo) return 0
    const finger = fret - base + 1
    return finger >= 1 && finger <= 4 ? finger : undefined
  })
}
