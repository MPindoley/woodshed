import { describe, expect, it } from 'vitest'
import { QUALITIES, type QualityId } from '../theory/chords'
import { SCALES, type ScaleId } from '../theory/scales'
import { ROOTS, rootFor } from './constants'

// Hand-written: how players write the five black-key roots. Everything else keeps its flat (and F# its sharp).
const chords: [QualityId, string][] = [
  ['maj', 'Db Eb F# Ab Bb'],
  ['7', 'Db Eb F# Ab Bb'],
  ['maj7', 'Db Eb F# Ab Bb'],
  ['sus4', 'Db Eb F# Ab Bb'],
  ['min', 'C# D# F# G# Bb'],
  ['m7', 'C# D# F# G# Bb'],
  ['dim', 'C# D# F# G# A#'],
  ['m7b5', 'C# D# F# G# A#'],
  ['7b9', 'C# Eb F# G# Bb'], // C#7b9 and G#7b9 are the 5 of F#- and C#-
]
const scales: [ScaleId, string][] = [
  ['major', 'Db Eb F# Ab Bb'],
  ['major-pentatonic', 'Db Eb F# Ab Bb'],
  ['mixolydian', 'Db Eb F# Ab Bb'],
  ['natural-minor', 'C# D# F# G# Bb'],
  ['minor-pentatonic', 'C# D# F# G# Bb'],
  ['phrygian', 'C# D# F# G# A#'],
]

describe('rootFor', () => {
  const black = ['Db', 'Eb', 'F#', 'Ab', 'Bb'] as const
  it.each(chords)('%s chords', (id, expected) => {
    expect(black.map((r) => rootFor(r, QUALITIES[id].formula)).join(' ')).toBe(expected)
  })
  it.each(scales)('%s scales', (id, expected) => {
    expect(black.map((r) => rootFor(r, SCALES[id].formula)).join(' ')).toBe(expected)
  })
  it('leaves the white keys alone', () => {
    const white = ROOTS.filter((r) => r.length === 1)
    for (const id of ['min', 'maj', 'dim'] as const)
      expect(white.map((r) => rootFor(r, QUALITIES[id].formula))).toEqual(white)
  })
})
