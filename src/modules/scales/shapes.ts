import { bluesBoxes, pentatonicBoxes, scalePositions, threeNps } from '../../theory/caged'
import { neck as neckOf, type NeckOptions } from '../../theory/fretboard'
import { SCALES, type ScaleId } from '../../theory/scales'
import type { FretNote } from '../../theory/types'

export interface Shape {
  name: string
  /** The name on a shape chip: Box 1 · E, E shape, Pattern 1. */
  short: string
  notes: FretNote[]
  window: [number, number]
}

const shape = (name: string, short: string, notes: FretNote[], capo: number): Shape => {
  const frets = notes.map((n) => n.fret)
  const window: [number, number] = [Math.min(...frets), Math.max(...frets)]
  return { name: `${name} · from fret ${window[0] - capo}`, short, notes, window }
}

/** The positions a scale is practiced in: pentatonic or blues boxes, or CAGED positions and 3NPS patterns. */
export function shapesFor(
  root: string,
  id: ScaleId,
  opts: NeckOptions = {},
): { positions: Shape[]; nps: Shape[] } {
  const { capo } = neckOf(opts)
  const byFret = (a: Shape, b: Shape) => a.window[0] - b.window[0]
  const boxes =
    id === 'minor-pentatonic' || id === 'major-pentatonic'
      ? pentatonicBoxes(root, id === 'minor-pentatonic' ? 'minor' : 'major', opts)
      : id === 'blues' || id === 'major-blues'
        ? bluesBoxes(root, id === 'blues' ? 'minor' : 'major', opts)
        : undefined
  if (boxes)
    return {
      positions: boxes
        .map((b) =>
          shape(`Box ${b.number} (${b.letter} shape)`, `Box ${b.number} · ${b.letter}`, b.notes, capo),
        )
        .sort(byFret),
      nps: [],
    }
  return {
    positions: scalePositions(root, id, opts)
      .map((p) => shape(`${p.letter} shape position`, `${p.letter} shape`, p.notes, capo))
      .sort(byFret),
    nps:
      SCALES[id].formula.length === 7
        ? threeNps(root, id, opts)
            .map((p) =>
              shape(`3 notes per string, pattern ${p.number}`, `Pattern ${p.number}`, p.notes, capo),
            )
            .sort(byFret)
        : [],
  }
}

/** Pentatonic and blues scales mix with the other pentatonic of the same root (minor with major). */
export function mixPartner(id: ScaleId): ScaleId | undefined {
  if (id === 'minor-pentatonic' || id === 'blues') return 'major-pentatonic'
  if (id === 'major-pentatonic' || id === 'major-blues') return 'minor-pentatonic'
}

/** A scale named as in a sentence: "A minor pentatonic", "A major (Ionian)", but "A Dorian" (modes keep the capital). */
export function scaleName(root: string, id: ScaleId): string {
  return `${root} ${SCALES[id].name.replace(/^(Major|Minor|Natural|Harmonic|Melodic|Blues|Whole|Half)\b/, (w) => w.toLowerCase())}`
}

export interface BoxStep {
  string: number
  /** Going up (low string to high) or back down. */
  up: boolean
  /** The box's notes on this string, in the order played. */
  notes: FretNote[]
}

/**
 * One pentatonic box at its lowest place on the neck, string by string: up from the low E to the high e, then
 * back down, each string's notes in the order played.
 */
export function boxClimb(
  root: string,
  kind: 'major' | 'minor',
  box: number,
  opts: NeckOptions = {},
): BoxStep[] {
  const low = (notes: FretNote[]) => Math.min(...notes.map((n) => n.fret))
  const shape = pentatonicBoxes(root, kind, opts)
    .filter((b) => b.number === box)
    .sort((a, b) => low(a.notes) - low(b.notes))[0]
  if (!shape) return []
  const strings = [6, 5, 4, 3, 2, 1].map((string) => ({
    string,
    notes: shape.notes.filter((n) => n.string === string).sort((a, b) => a.midi - b.midi),
  }))
  return [
    ...strings.map((s) => ({ ...s, up: true })),
    ...[...strings].reverse().map((s) => ({ ...s, up: false, notes: [...s.notes].reverse() })),
  ]
}
