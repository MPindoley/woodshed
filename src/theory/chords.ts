import { Note } from 'tonal'
import { degreeToInterval } from './intervals'
import type { Degree, SpelledNote } from './types'

export interface Quality {
  name: string
  /** Suffix after a letter root: 'm' in Em. */
  symbol: string
  /** Suffix after a Nashville number: '-' in 6-. */
  number: string
  formula: Degree[]
  /** Degrees a voicing may leave out. */
  optional: Degree[]
}

const q = (name: string, symbol: string, number: string, formula: string, optional = ''): Quality => ({
  name,
  symbol,
  number,
  formula: formula.split(' '),
  optional: optional ? optional.split(' ') : [],
})

export const QUALITIES = {
  maj: q('major', '', '', '1 3 5'),
  min: q('minor', 'm', '-', '1 b3 5'),
  dim: q('diminished', 'dim', '°', '1 b3 b5'),
  aug: q('augmented', 'aug', '+', '1 3 #5'),
  sus2: q('suspended 2', 'sus2', 'sus2', '1 2 5'),
  sus4: q('suspended 4', 'sus4', 'sus4', '1 4 5'),
  '6': q('major 6', '6', '6', '1 3 5 6', '5'),
  '7': q('dominant 7', '7', '7', '1 3 5 b7', '5'),
  maj7: q('major 7', 'maj7', 'maj7', '1 3 5 7', '5'),
  m7: q('minor 7', 'm7', '-7', '1 b3 5 b7', '5'),
  m7b5: q('half-diminished', 'm7b5', 'ø', '1 b3 b5 b7'),
  dim7: q('diminished 7', 'dim7', '°7', '1 b3 b5 bb7'),
  add9: q('add 9', 'add9', 'add9', '1 3 5 9', '5'),
  '9': q('dominant 9', '9', '9', '1 3 5 b7 9', '5'),
  maj9: q('major 9', 'maj9', 'maj9', '1 3 5 7 9', '5'),
  m9: q('minor 9', 'm9', '-9', '1 b3 5 b7 9', '5'),
  '11': q('dominant 11', '11', '11', '1 5 b7 9 11', '5'),
  '13': q('dominant 13', '13', '13', '1 3 5 b7 9 13', '5 9'),
  '7#9': q('dominant 7 sharp 9', '7#9', '7#9', '1 3 5 b7 #9', '5'),
  '7b9': q('dominant 7 flat 9', '7b9', '7b9', '1 3 5 b7 b9', '5'),
} satisfies Record<string, Quality>

export type QualityId = keyof typeof QUALITIES

export interface Chord {
  root: string
  quality: QualityId
  symbol: string
  notes: SpelledNote[]
}

/** Spell a chord by transposing the root by each formula degree. */
export function chord(root: string, quality: QualityId): Chord {
  const notes = QUALITIES[quality].formula.map((degree) => ({
    note: Note.transpose(root, degreeToInterval(degree)),
    degree,
  }))
  return { root, quality, symbol: chordSymbol(root, quality), notes }
}

export function chordSymbol(root: string, quality: QualityId, bass?: string): string {
  return root + QUALITIES[quality].symbol + (bass ? `/${bass}` : '')
}

/** Nashville label for a chord on a degree: ('2', 'min') → '2-', ('5', '7') → '57' (UI superscripts the suffix). */
export function numberLabel(degree: Degree, quality: QualityId): string {
  return degree + QUALITIES[quality].number
}
