import { Note } from 'tonal'
import { chord, numberLabel, type QualityId } from './chords'
import { degreeToInterval } from './intervals'
import type { Degree, SpelledNote } from './types'

export interface ScaleDef {
  name: string
  formula: Degree[]
  /** Quality of the tonic chord; picks major or minor CAGED shapes. */
  tonic: 'major' | 'minor'
}

const s = (name: string, formula: string, tonic: ScaleDef['tonic']): ScaleDef => ({
  name,
  formula: formula.split(' '),
  tonic,
})

export const SCALES = {
  'major-pentatonic': s('Major pentatonic', '1 2 3 5 6', 'major'),
  'minor-pentatonic': s('Minor pentatonic', '1 b3 4 5 b7', 'minor'),
  blues: s('Blues (minor pentatonic + b5)', '1 b3 4 b5 5 b7', 'minor'),
  'major-blues': s('Major blues (major pentatonic + b3)', '1 2 b3 3 5 6', 'major'),
  major: s('Major (Ionian)', '1 2 3 4 5 6 7', 'major'),
  dorian: s('Dorian', '1 2 b3 4 5 6 b7', 'minor'),
  phrygian: s('Phrygian', '1 b2 b3 4 5 b6 b7', 'minor'),
  lydian: s('Lydian', '1 2 3 #4 5 6 7', 'major'),
  mixolydian: s('Mixolydian', '1 2 3 4 5 6 b7', 'major'),
  'natural-minor': s('Natural minor (Aeolian)', '1 2 b3 4 5 b6 b7', 'minor'),
  locrian: s('Locrian', '1 b2 b3 4 b5 b6 b7', 'minor'),
  'harmonic-minor': s('Harmonic minor', '1 2 b3 4 5 b6 7', 'minor'),
  'melodic-minor': s('Melodic minor', '1 2 b3 4 5 6 7', 'minor'),
  'phrygian-dominant': s('Phrygian dominant', '1 b2 3 4 5 b6 b7', 'major'),
  'whole-half-diminished': s('Whole-half diminished', '1 2 b3 4 b5 b6 bb7 7', 'minor'),
  'half-whole-diminished': s('Half-whole diminished', '1 b2 #2 3 #4 5 6 b7', 'major'),
  'whole-tone': s('Whole tone', '1 2 3 #4 #5 b7', 'major'),
  // The blues and funk scale over a 7#9: its b3 is spelled as the chord's own #9.
  'minor-pentatonic-3': s('Minor pentatonic + 3', '1 #9 3 4 5 b7', 'major'),
} satisfies Record<string, ScaleDef>

export type ScaleId = keyof typeof SCALES

export const MAJOR_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'] as const

export const relativeMinor = (majorTonic: string) => Note.transpose(majorTonic, '6M')

/** The minor key on a major key's own tonic: C# and G# minor for Db and Ab, whose minors need Fb and double flats. */
export const parallelMinor = (majorTonic: string) =>
  majorTonic === 'Db' ? 'C#' : majorTonic === 'Ab' ? 'G#' : majorTonic

export function scale(root: string, id: ScaleId): SpelledNote[] {
  return SCALES[id].formula.map((degree) => ({
    note: Note.transpose(root, degreeToInterval(degree)),
    degree,
  }))
}

export interface ScaleChord {
  root: string
  degree: Degree
  quality: QualityId
  symbol: string
  number: string
}

/** Every chord of the given qualities on a scale note whose spelled tones all lie in the scale. */
export function chordsInScale(
  root: string,
  id: ScaleId,
  qualities: QualityId[] = ['maj', 'min', 'dim', 'aug'],
): ScaleChord[] {
  const notes = scale(root, id)
  const names = new Set(notes.map((n) => n.note))
  return notes.flatMap(({ note, degree }) =>
    qualities
      .map((quality) => chord(note, quality))
      .filter((c) => c.notes.every((n) => names.has(n.note)))
      .map((c) => ({
        root: note,
        degree,
        quality: c.quality,
        symbol: c.symbol,
        number: numberLabel(degree, c.quality),
      })),
  )
}

/** The seven modes from brightest to darkest; each step flattens exactly one degree. */
export const MODE_ORDER = [
  'lydian',
  'major',
  'mixolydian',
  'dorian',
  'natural-minor',
  'phrygian',
  'locrian',
] as const satisfies ScaleId[]

/** Degrees of `to` that `from` doesn't have: the notes that change when you switch modes. */
export function modeChanges(from: ScaleId, to: ScaleId): Degree[] {
  const had = new Set<Degree>(SCALES[from].formula)
  return SCALES[to].formula.filter((d) => !had.has(d))
}

export type Mode = (typeof MODE_ORDER)[number]
export const isMode = (id: ScaleId): id is Mode => (MODE_ORDER as readonly ScaleId[]).includes(id)
