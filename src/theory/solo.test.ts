import { describe, expect, it } from 'vitest'
import { QUALITIES, chord, type QualityId } from './chords'
import { scale } from './scales'
import {
  PARENT,
  enclosure,
  guideDegrees,
  guideToneLine,
  holdsShape,
  isExtended,
  isInverted,
  isRepeat,
  isTransposed,
  noteRole,
} from './solo'
import type { Key } from './types'

const A: Key = { tonic: 'A', mode: 'major' }
const G: Key = { tonic: 'G', mode: 'major' }
const Em: Key = { tonic: 'E', mode: 'minor' }
const A7 = { root: 'A', quality: '7' as const }
const D7 = { root: 'D', quality: '7' as const }
const E7 = { root: 'E', quality: '7' as const }

describe('PARENT', () => {
  const qualities = Object.keys(QUALITIES) as QualityId[]

  it.each(qualities)('the scale of a %s chord holds every chord tone, spelled the same', (quality) => {
    for (const root of ['C', 'E', 'Bb', 'F#']) {
      const names = scale(root, PARENT[quality]).map((n) => n.note)
      expect(names).toEqual(expect.arrayContaining(chord(root, quality).notes.map((n) => n.note)))
    }
  })

  it('names the scales of the altered chords', () => {
    expect(PARENT['7b9']).toBe('phrygian-dominant')
    expect(PARENT['7#9']).toBe('minor-pentatonic-3')
    expect(PARENT.aug).toBe('whole-tone')
    expect(PARENT.dim7).toBe('whole-half-diminished')
  })
})

describe('noteRole', () => {
  // Hand-written reference: [key, chord, midi, role, note, degree from chord root, degree from tonic]
  const table: [
    Key,
    { root: string; quality: keyof typeof PARENT },
    number,
    string,
    string,
    string,
    string,
  ][] = [
    [A, A7, 61, 'chord', 'C#', '3', '3'],
    [A, A7, 67, 'chord', 'G', 'b7', 'b7'],
    [A, A7, 60, 'scale', 'C', 'b3', 'b3'], // the blue b3 over the I7
    [A, A7, 58, 'outside', 'Bb', 'b2', 'b2'], // b9 over A7: not in A major, A Mixolydian or the blue notes
    [A, A7, 62, 'scale', 'D', '4', '4'],
    [A, D7, 66, 'chord', 'F#', '3', '6'],
    [A, D7, 60, 'chord', 'C', 'b7', 'b3'],
    [A, D7, 68, 'scale', 'G#', '#4', '7'], // in the key, the #11 of D7
    [A, E7, 63, 'scale', 'D#', '7', '#4'], // the blue b5 of A, named from E as its 7
    [A, E7, 62, 'chord', 'D', 'b7', '4'],
    [G, { root: 'G', quality: 'maj' }, 59, 'chord', 'B', '3', '3'],
    [G, { root: 'D', quality: 'maj' }, 64, 'scale', 'E', '2', '6'],
    [G, { root: 'E', quality: 'min' }, 67, 'chord', 'G', 'b3', '1'],
    [G, { root: 'C', quality: 'maj' }, 66, 'scale', 'F#', '#4', '7'],
    [G, { root: 'C', quality: 'maj' }, 61, 'scale', 'Db', 'b2', 'b5'], // the blue b5 of G
    [G, { root: 'C', quality: 'maj' }, 63, 'outside', 'Eb', 'b3', 'b6'],
    [Em, { root: 'E', quality: 'min' }, 66, 'scale', 'F#', '2', '2'],
    [Em, { root: 'B', quality: '7' }, 63, 'chord', 'D#', '3', '7'],
  ]
  it.each(table)(
    'in %o over %o, MIDI %i is %s %s (%s, key %s)',
    (key, c, midi, role, note, degree, keyDegree) => {
      expect(noteRole(midi, c, key)).toEqual({ role, note, degree, keyDegree })
    },
  )
})

describe('noteRole: a note against the chord’s own 3rd or 7th', () => {
  const C: Key = { tonic: 'C', mode: 'major' }
  const Am: Key = { tonic: 'A', mode: 'minor' }
  // Hand-written reference: [key, root, quality, MIDI, role, note, degree from the chord root]
  const table: [Key, string, QualityId, number, string, string, string][] = [
    [A, 'A', '7', 68, 'outside', 'G#', '7'], // 7 over b7
    [A, 'D', '7', 61, 'outside', 'C#', '7'],
    [A, 'E', 'm7', 63, 'outside', 'D#', '7'],
    [C, 'C', 'm7', 64, 'outside', 'E', '3'], // the 1-7 of a funk vamp in a major key
    [C, 'C', 'm7', 71, 'outside', 'B', '7'],
    [C, 'C', 'maj7', 70, 'outside', 'Bb', 'b7'], // b7 over 7
    [G, 'C', 'maj7', 70, 'outside', 'Bb', 'b7'], // the key's blue b3, but against a major 7th
    [C, 'F', 'min', 69, 'outside', 'A', '3'], // 3 over a minor chord
    [C, 'D', 'm7', 66, 'outside', 'F#', '3'], // the blue b5 of the key, against a minor 3rd
    [C, 'E', '7', 67, 'outside', 'G', 'b3'], // b3 over 3: in the key, but no blue note of it
    [C, 'A', '7', 60, 'outside', 'C', 'b3'],
    [C, 'E', '7', 63, 'outside', 'D#', '7'], // the key's b3, as the 7 of 37
    [C, 'B', 'dim7', 69, 'outside', 'A', 'b7'], // b7 over bb7
    // Kept: the blue notes over major and dominant chords, and the #11.
    [C, 'C', 'maj', 63, 'scale', 'Eb', 'b3'],
    [C, 'C', '7', 63, 'scale', 'Eb', 'b3'],
    [A, 'E', '7', 67, 'scale', 'G', 'b3'], // the b7 of the key over its 57: the minor pentatonic there
    [Am, 'E', '7', 67, 'scale', 'G', 'b3'],
    [C, 'C', '7', 66, 'scale', 'Gb', 'b5'], // the passing b5
    [C, 'G', '7', 66, 'scale', 'F#', '7'],
    [A, 'D', '7', 68, 'scale', 'G#', '#4'], // the #11 of a dominant
    [C, 'C', 'maj', 70, 'scale', 'Bb', 'b7'], // a triad has no 7th to contradict
    [C, 'E', '7#9', 67, 'chord', 'F##', '#9'],
  ]
  it.each(table)('in %o over %s%s, MIDI %i is %s %s (%s)', (key, root, quality, midi, role, note, degree) => {
    expect(noteRole(midi, { root, quality }, key)).toMatchObject({ role, note, degree })
  })
})

describe('guideDegrees', () => {
  it('is the 3rd and 7th, or the 3rd and 5th of a triad', () => {
    expect(guideDegrees('7')).toEqual(['3', 'b7'])
    expect(guideDegrees('m7')).toEqual(['b3', 'b7'])
    expect(guideDegrees('maj')).toEqual(['3', '5'])
    expect(guideDegrees('min')).toEqual(['b3', '5'])
    expect(guideDegrees('6')).toEqual(['3', '6'])
    expect(guideDegrees('dim7')).toEqual(['b3', 'bb7'])
    expect(guideDegrees('sus4')).toEqual(['4', '5'])
  })
})

describe('guideToneLine', () => {
  const blues = [A7, D7, A7, E7, D7, A7]
  const line = guideToneLine(blues, [4, 8])

  it('gives each chord one of its guide tones, inside the window', () => {
    line.forEach((n, i) => {
      expect(n).not.toBeNull()
      expect(guideDegrees(blues[i]!.quality)).toContain(n!.degree)
      expect(n!.fret).toBeGreaterThanOrEqual(4)
      expect(n!.fret).toBeLessThanOrEqual(8)
    })
  })

  it('starts on the first 3rd and moves at most a whole step between chords', () => {
    expect(line[0]!.degree).toBe('3')
    for (let i = 1; i < line.length; i++)
      expect(Math.abs(line[i]!.midi - line[i - 1]!.midi)).toBeLessThanOrEqual(2)
  })

  it('takes the classic half-step moves: C# (3 of A7) to C (b7 of D7) to C#', () => {
    expect(line.slice(0, 3).map((n) => n!.note)).toEqual(['C#', 'C', 'C#'])
  })
})

describe('enclosure', () => {
  it('approaches from the scale note above and the half step below', () => {
    expect(enclosure('B', 59, G)).toEqual({ above: { note: 'C', midi: 60 }, below: { note: 'A#', midi: 58 } })
    expect(enclosure('C#', 61, A)).toEqual({
      above: { note: 'D', midi: 62 },
      below: { note: 'B#', midi: 60 },
    })
    // F# to G is a half step above in G major
    expect(enclosure('F#', 66, G)).toEqual({
      above: { note: 'G', midi: 67 },
      below: { note: 'E#', midi: 65 },
    })
    // Above is always the next scale tone up, even from a target outside the key
    expect(enclosure('Bb', 58, G).above).toEqual({ note: 'B', midi: 59 })
  })
})

describe('motif comparisons', () => {
  const m = [60, 62, 64, 60]
  it('repeat: the same pitches', () => {
    expect(isRepeat(m, [60, 62, 64, 60])).toBe(true)
    expect(isRepeat(m, [72, 74, 76, 72])).toBe(true) // an octave up still repeats
    expect(isRepeat(m, [60, 62, 65, 60])).toBe(false)
  })
  it('transpose: the same contour from another note', () => {
    expect(isTransposed(m, [62, 64, 65, 62])).toBe(true) // diatonic: intervals change, contour holds
    expect(isTransposed(m, [60, 62, 64, 60])).toBe(false)
    expect(isTransposed(m, [62, 60, 65, 62])).toBe(false)
  })
  it('invert: the contour mirrored', () => {
    expect(isInverted(m, [64, 62, 60, 64])).toBe(true)
    expect(isInverted(m, [60, 62, 64, 60])).toBe(false)
    expect(isInverted([60, 60, 62], [64, 64, 62])).toBe(true)
  })
  it('extend: the motif and at least two more notes', () => {
    expect(isExtended(m, [60, 62, 64, 60, 62, 59])).toBe(true)
    expect(isExtended(m, [60, 62, 64, 60, 62])).toBe(false)
    expect(isExtended(m, [62, 64, 65, 62, 64, 60])).toBe(false)
  })
})

describe('holdsShape', () => {
  const lick = [60, 63, 65, 67]
  it('finds the exact intervals anywhere in the heard notes, from any pitch or octave', () => {
    expect(holdsShape(lick, [50, 60, 63, 65, 67, 40])).toBe(true)
    expect(holdsShape(lick, [69, 72, 74, 76])).toBe(true) // another key
    expect(holdsShape(lick, [48, 51, 53, 55])).toBe(true) // an octave down
  })
  it('wants every interval, not just the contour', () => {
    expect(holdsShape(lick, [60, 62, 65, 67])).toBe(false)
    expect(holdsShape(lick, [60, 63, 65])).toBe(false)
  })
  it('counts a repeated note once, in the lick and in what was heard', () => {
    expect(holdsShape([60, 60, 63, 65], [70, 73, 73, 75])).toBe(true)
    expect(holdsShape([60, 60], [62, 62])).toBe(false) // one pitch is no shape
  })
})
