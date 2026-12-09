import { describe, expect, it } from 'vitest'
import { QUALITIES, chord, chordSymbol, type QualityId } from './chords'

// Hand-written reference spellings. Do not regenerate these from tonal.
const ON_C: [QualityId, string][] = [
  ['maj', 'C E G'],
  ['min', 'C Eb G'],
  ['dim', 'C Eb Gb'],
  ['aug', 'C E G#'],
  ['sus2', 'C D G'],
  ['sus4', 'C F G'],
  ['6', 'C E G A'],
  ['7', 'C E G Bb'],
  ['maj7', 'C E G B'],
  ['m7', 'C Eb G Bb'],
  ['m7b5', 'C Eb Gb Bb'],
  ['dim7', 'C Eb Gb Bbb'],
  ['add9', 'C E G D'],
  ['9', 'C E G Bb D'],
  ['maj9', 'C E G B D'],
  ['m9', 'C Eb G Bb D'],
  ['11', 'C G Bb D F'],
  ['13', 'C E G Bb D A'],
  ['7#9', 'C E G Bb D#'],
  ['7b9', 'C E G Bb Db'],
]

const OTHER_ROOTS: [string, QualityId, string][] = [
  ['F#', 'maj7', 'F# A# C# E#'],
  ['Bb', '7', 'Bb D F Ab'],
  ['Eb', 'm7', 'Eb Gb Bb Db'],
  ['G#', 'dim', 'G# B D'],
  ['Db', 'aug', 'Db F A'],
  ['B', 'm7b5', 'B D F A'],
  ['E', '7#9', 'E G# B D F##'],
  ['Ab', 'maj9', 'Ab C Eb G Bb'],
  ['F', '13', 'F A C Eb G D'],
  ['A', '7b9', 'A C# E G Bb'],
  ['D', 'sus4', 'D G A'],
  ['E', 'sus2', 'E F# B'],
  ['Gb', '6', 'Gb Bb Db Eb'],
  ['C#', 'm9', 'C# E G# B D#'],
  ['Bb', 'dim7', 'Bb Db Fb Abb'],
  ['F', '11', 'F C Eb G Bb'],
  ['D', 'add9', 'D F# A E'],
  ['G', 'min', 'G Bb D'],
  ['B', 'maj', 'B D# F#'],
]

const notesOf = (root: string, q: QualityId) =>
  chord(root, q)
    .notes.map((n) => n.note)
    .join(' ')

describe('chord spelling', () => {
  it('covers every SPEC quality plus augmented', () => {
    expect(Object.keys(QUALITIES).sort()).toEqual(ON_C.map(([q]) => q).sort())
  })

  it.each(ON_C)('C %s = %s', (q, expected) => {
    expect(notesOf('C', q)).toBe(expected)
  })

  it.each(OTHER_ROOTS)('%s %s = %s', (root, q, expected) => {
    expect(notesOf(root, q)).toBe(expected)
  })
})

describe('chord degrees', () => {
  it('C7 is 1 3 5 b7', () => {
    expect(chord('C', '7').notes.map((n) => n.degree)).toEqual(['1', '3', '5', 'b7'])
  })

  it('C13 keeps compound degrees 9 and 13', () => {
    expect(chord('C', '13').notes.map((n) => n.degree)).toEqual(['1', '3', '5', 'b7', '9', '13'])
  })
})

describe('chordSymbol', () => {
  it.each([
    ['C', 'maj', undefined, 'C'],
    ['E', 'min', undefined, 'Em'],
    ['B', 'dim', undefined, 'Bdim'],
    ['F', 'maj7', undefined, 'Fmaj7'],
    ['D', 'm7', undefined, 'Dm7'],
    ['G', 'maj', 'B', 'G/B'],
  ] as const)('%s %s over %s → %s', (root, q, bass, expected) => {
    expect(chordSymbol(root, q, bass)).toBe(expected)
  })
})
