import { describe, expect, it } from 'vitest'
import {
  MAJOR_KEYS,
  SCALES,
  chordsInScale,
  parallelMinor,
  relativeMinor,
  scale,
  type ScaleId,
  MODE_ORDER,
  isMode,
  modeChanges,
} from './scales'

const notesOf = (root: string, id: ScaleId) =>
  scale(root, id)
    .map((n) => n.note)
    .join(' ')

// Hand-written key signatures for all 15 major keys.
const MAJOR_SCALES: [string, string][] = [
  ['C', 'C D E F G A B'],
  ['G', 'G A B C D E F#'],
  ['D', 'D E F# G A B C#'],
  ['A', 'A B C# D E F# G#'],
  ['E', 'E F# G# A B C# D#'],
  ['B', 'B C# D# E F# G# A#'],
  ['F#', 'F# G# A# B C# D# E#'],
  ['C#', 'C# D# E# F# G# A# B#'],
  ['F', 'F G A Bb C D E'],
  ['Bb', 'Bb C D Eb F G A'],
  ['Eb', 'Eb F G Ab Bb C D'],
  ['Ab', 'Ab Bb C Db Eb F G'],
  ['Db', 'Db Eb F Gb Ab Bb C'],
  ['Gb', 'Gb Ab Bb Cb Db Eb F'],
  ['Cb', 'Cb Db Eb Fb Gb Ab Bb'],
]

const OTHER_SCALES: [string, ScaleId, string][] = [
  ['A', 'natural-minor', 'A B C D E F G'],
  ['D', 'natural-minor', 'D E F G A Bb C'],
  ['C#', 'natural-minor', 'C# D# E F# G# A B'],
  ['Bb', 'natural-minor', 'Bb C Db Eb F Gb Ab'],
  ['D#', 'natural-minor', 'D# E# F# G# A# B C#'],
  ['A', 'minor-pentatonic', 'A C D E G'],
  ['A', 'blues', 'A C D Eb E G'],
  ['A', 'major-pentatonic', 'A B C# E F#'],
  ['A', 'major-blues', 'A B C C# E F#'],
  ['A', 'harmonic-minor', 'A B C D E F G#'],
  ['A', 'melodic-minor', 'A B C D E F# G#'],
  ['D', 'dorian', 'D E F G A B C'],
  ['E', 'phrygian', 'E F G A B C D'],
  ['F', 'lydian', 'F G A B C D E'],
  ['G', 'mixolydian', 'G A B C D E F'],
  ['B', 'locrian', 'B C D E F G A'],
  ['G', 'major-pentatonic', 'G A B D E'],
  ['E', 'minor-pentatonic', 'E G A B D'],
  ['E', 'phrygian-dominant', 'E F G# A B C D'], // A harmonic minor from its 5
  ['G', 'phrygian-dominant', 'G Ab B C D Eb F'],
  ['B', 'whole-half-diminished', 'B C# D E F G Ab A#'],
  ['C', 'whole-half-diminished', 'C D Eb F Gb Ab Bbb B'],
  ['E', 'half-whole-diminished', 'E F F## G# A# B C# D'],
  ['C', 'half-whole-diminished', 'C Db D# E F# G A Bb'],
  ['C', 'whole-tone', 'C D E F# G# Bb'],
  ['E', 'minor-pentatonic-3', 'E F## G# A B D'],
  ['A', 'minor-pentatonic-3', 'A B# C# D E G'],
]

describe('parallelMinor', () => {
  it('spells the minor key on every tonic offered with single accidentals: C# and G# on Db and Ab', () => {
    expect(MAJOR_KEYS.map(parallelMinor)).toEqual([
      ...['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'Eb', 'Bb', 'F'],
    ])
    for (const k of MAJOR_KEYS) expect(notesOf(parallelMinor(k), 'natural-minor')).not.toMatch(/bb|##|Fb/)
  })
})

describe('scale spelling', () => {
  it('has the 13 SPEC scales and the 5 that fit 7b9, dim7, aug and 7#9', () => {
    expect(Object.keys(SCALES)).toHaveLength(18)
  })

  it.each(MAJOR_SCALES)('%s major = %s', (root, expected) => {
    expect(notesOf(root, 'major')).toBe(expected)
  })

  it.each(OTHER_SCALES)('%s %s = %s', (root, id, expected) => {
    expect(notesOf(root, id)).toBe(expected)
  })

  it('labels Phrygian degrees from the root', () => {
    expect(scale('E', 'phrygian').map((n) => n.degree)).toEqual(['1', 'b2', 'b3', '4', '5', 'b6', 'b7'])
  })

  it('labels the blues scale with its b5', () => {
    expect(scale('A', 'blues').map((n) => n.degree)).toEqual(['1', 'b3', '4', 'b5', '5', 'b7'])
  })
})

describe('keys', () => {
  it('offers the 12 guitar-friendly major keys', () => {
    expect(MAJOR_KEYS).toEqual(['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'])
  })

  it('spells their relative minors', () => {
    expect(MAJOR_KEYS.map(relativeMinor)).toEqual([
      'A',
      'E',
      'B',
      'F#',
      'C#',
      'G#',
      'D#',
      'Bb',
      'F',
      'C',
      'G',
      'D',
    ])
  })
})

describe('chordsInScale', () => {
  const labels = (root: string, id: ScaleId, qualities?: Parameters<typeof chordsInScale>[2]) =>
    chordsInScale(root, id, qualities).map((c) => c.number)

  it('G major triads are 1 2- 3- 4 5 6- 7°', () => {
    expect(labels('G', 'major')).toEqual(['1', '2-', '3-', '4', '5', '6-', '7°'])
    expect(chordsInScale('G', 'major').map((c) => c.symbol)).toEqual([
      'G',
      'Am',
      'Bm',
      'C',
      'D',
      'Em',
      'F#dim',
    ])
  })

  it('G major sevenths', () => {
    expect(labels('G', 'major', ['maj7', 'm7', '7', 'm7b5'])).toEqual([
      '1maj7',
      '2-7',
      '3-7',
      '4maj7',
      '57',
      '6-7',
      '7ø',
    ])
  })

  it('A harmonic minor triads include the augmented b3', () => {
    expect(labels('A', 'harmonic-minor')).toEqual(['1-', '2°', 'b3+', '4-', '5', 'b6', '7°'])
  })

  it('A minor pentatonic contains only Am and C as triads', () => {
    expect(labels('A', 'minor-pentatonic')).toEqual(['1-', 'b3'])
  })

  it('finds sus chords inside the pentatonic', () => {
    expect(labels('A', 'minor-pentatonic', ['sus2', 'sus4'])).toContain('4sus2')
  })
})

describe('mode colors', () => {
  it('orders the modes bright to dark, one flattened degree per step', () => {
    expect(MODE_ORDER).toEqual([
      'lydian',
      'major',
      'mixolydian',
      'dorian',
      'natural-minor',
      'phrygian',
      'locrian',
    ])
    const steps = MODE_ORDER.slice(1).map((m, i) => modeChanges(MODE_ORDER[i]!, m))
    expect(steps).toEqual([['4'], ['b7'], ['b3'], ['b6'], ['b2'], ['b5']])
  })

  it('knows which scales are modes', () => {
    expect(MODE_ORDER.every(isMode)).toBe(true)
    expect(isMode('blues')).toBe(false)
  })

  it('reports the raised degree going brighter', () => {
    expect(modeChanges('dorian', 'mixolydian')).toEqual(['3'])
  })
})
