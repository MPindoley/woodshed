// What the scale runner plays: one position up and down (unit 1.3), or the five pentatonic boxes joined (unit 2.1).
import { pentatonicBoxes, scalePositions, type ScalePosition } from './caged'
import type { NeckOptions } from './fretboard'
import type { LickNote } from './licks'
import type { ScaleId } from './scales'
import type { FretNote } from './types'

export type RunShape = 'straight' | 'thirds' | 'threes' | 'fours'

const lowest = (notes: readonly FretNote[]) => Math.min(...notes.map((n) => n.fret))

/** The scale's five positions, each at its lowest place on the neck, going up. */
export function runPositions(tonic: string, id: ScaleId, opts: NeckOptions = {}): ScalePosition[] {
  const byLetter = new Map<string, ScalePosition>()
  for (const p of scalePositions(tonic, id, opts)) if (!byLetter.has(p.letter)) byLetter.set(p.letter, p)
  return [...byLetter.values()].sort((a, b) => lowest(a.notes) - lowest(b.notes))
}

/** Notes one after another in 8ths (2 steps of a 16th), the last one held for a beat; no pitch twice in a row. */
const inEighths = (notes: FretNote[]): LickNote[] => {
  const line = notes.filter((n, i) => n.midi !== notes[i - 1]?.midi)
  return line.map((n, i) => ({ ...n, at: 2 * i, dur: i === line.length - 1 ? 4 : 2, tech: [] }))
}

/** Offsets from each scale note, going up, for a shape. */
const FIGURES: Record<RunShape, number[]> = {
  straight: [0],
  thirds: [0, 2],
  threes: [0, 1, 2],
  fours: [0, 1, 2, 3],
}

/** A figure from each of the notes in turn, as far as it fits. */
const along = (notes: FretNote[], figure: number[]) =>
  notes.flatMap((_, i) => (i + Math.max(...figure) < notes.length ? figure.map((o) => notes[i + o]!) : []))

/**
 * One position in 8ths: from its lowest root to the top note, down to the bottom note and home; in 3rds, or in groups
 * of three or four, the same way.
 */
export function positionRun(position: readonly FretNote[], tonic: string, shape: RunShape = 'straight') {
  const up = [...position].sort((a, b) => a.midi - b.midi)
  const root = up.findIndex((n) => n.note === tonic)
  const figure = FIGURES[shape]
  return inEighths([
    ...along(up.slice(root), figure),
    ...along([...up].reverse(), figure),
    // Home by step, whatever the figure.
    ...up.slice(0, root + 1),
  ])
}

/**
 * The minor pentatonic through its five boxes and back, in 8ths: up one box, across to the next on the top string,
 * down that one, across on the low string. From box 1, or from the lowest box when the five don't fit above it.
 */
export function joinedBoxes(tonic: string, opts: NeckOptions = {}): LickNote[] {
  const all = pentatonicBoxes(tonic, 'minor', opts).sort((a, b) => lowest(a.notes) - lowest(b.notes))
  const from = all.findIndex((b, i) => b.number === 1 && i + 5 <= all.length)
  const five = all.slice(Math.max(0, from), Math.max(0, from) + 5)
  const up = five.flatMap((b, i) => {
    const notes = [...b.notes].sort((x, y) => x.midi - y.midi)
    return i % 2 ? notes.reverse() : notes
  })
  return inEighths([...up, ...up.reverse()])
}
