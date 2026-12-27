import { describe, expect, it } from 'vitest'
import {
  CHROMATIC,
  DEGREE_SETS,
  INTERVALS,
  degreeNote,
  degreeOf,
  homeMidi,
  intervalPrompt,
  snapToScale,
  triadPrompt,
  type IntervalId,
} from './ear'

describe('ear degrees', () => {
  it('names every pitch as a chromatic degree spelled from the key', () => {
    expect(degreeOf('C', 63)).toEqual({ degree: 'b3', note: 'Eb' })
    expect(degreeOf('C', 66)).toEqual({ degree: '#4', note: 'F#' })
    expect(degreeOf('F', 70)).toEqual({ degree: '4', note: 'Bb' })
    expect(degreeOf('D', 54)).toEqual({ degree: '3', note: 'F#' })
    expect(degreeOf('Eb', 62)).toEqual({ degree: '7', note: 'D' })
    expect(degreeOf('A', 57)).toEqual({ degree: '1', note: 'A' })
  })

  it('places a degree at the octave nearest a pitch', () => {
    expect(degreeNote('G', '3', 60)).toEqual({ degree: '3', note: 'B', midi: 59 })
    expect(degreeNote('G', '1', 60)).toEqual({ degree: '1', note: 'G', midi: 55 })
    expect(degreeNote('Bb', 'b7', 64)).toEqual({ degree: 'b7', note: 'Ab', midi: 68 })
  })

  it('keeps the tonic in the middle register', () => {
    expect(['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'].map(homeMidi)).toEqual([
      60, 55, 62, 57, 52, 59, 54, 61, 56, 51, 58, 53,
    ])
  })

  it('snaps a pitch to the nearest scale tone of the key', () => {
    expect(snapToScale({ tonic: 'C', mode: 'major' }, 63.2)).toEqual({ degree: '3', note: 'E', midi: 64 })
    expect(snapToScale({ tonic: 'C', mode: 'major' }, 62.8)).toEqual({ degree: '2', note: 'D', midi: 62 })
    expect(snapToScale({ tonic: 'A', mode: 'minor' }, 61)).toEqual({ degree: 'b3', note: 'C', midi: 60 })
    expect(snapToScale({ tonic: 'G', mode: 'major' }, 66.1)).toEqual({ degree: '7', note: 'F#', midi: 66 })
  })

  it('has the degree sets', () => {
    expect(DEGREE_SETS.blues.degrees).toEqual(['1', 'b3', '4', 'b5', '5', 'b7'])
    expect(DEGREE_SETS.chromatic.degrees).toHaveLength(12)
  })

  it('puts every degree nearest a tritone over home from home up, the blues b5 included', () => {
    for (const tonic of ['C', 'A', 'F#', 'Eb']) {
      const over = (d: string) => degreeNote(tonic, d, homeMidi(tonic) + 6).midi - homeMidi(tonic)
      expect(CHROMATIC.map(over)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
      expect(DEGREE_SETS.blues.degrees.map(over)).toEqual([0, 3, 5, 6, 7, 10])
    }
    expect(degreeNote('A', 'b5', homeMidi('A') + 6).note).toBe('Eb')
  })
})

describe('intervals', () => {
  it('lists m2 to the octave', () => {
    expect(INTERVALS.map((i) => i.semis)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
  })

  it('spells both notes of a prompt', () => {
    expect(intervalPrompt('3M', 'up', 60)).toEqual({
      from: { note: 'C', midi: 60 },
      to: { note: 'E', midi: 64 },
    })
    expect(intervalPrompt('5P', 'down', 62)).toEqual({
      from: { note: 'D', midi: 62 },
      to: { note: 'G', midi: 55 },
    })
    expect(intervalPrompt('3m', 'up', 61).to).toEqual({ note: 'E', midi: 64 })
  })

  it('names a black-key root the way that needs the fewest sharps and flats', () => {
    const names = (id: IntervalId, dir: 'up' | 'down', midi: number) => {
      const { from, to } = intervalPrompt(id, dir, midi)
      return `${from.note} ${to.note}`
    }
    expect(names('7M', 'up', 56)).toBe('Ab G')
    expect(names('2m', 'up', 56)).toBe('G# A')
    expect(names('2m', 'down', 56)).toBe('Ab G')
    expect(names('4A', 'up', 54)).toBe('Gb C')
    // A tie keeps the names the root lists use.
    expect([49, 51, 54, 56, 58].map((m) => names('5P', 'up', m))).toEqual(
      ['Db Ab', 'Eb Bb', 'F# C#', 'Ab Eb', 'Bb F'], // hand-written
    )
    for (const { id } of INTERVALS)
      for (const dir of ['up', 'down'] as const)
        for (let midi = 40; midi < 52; midi++) expect(names(id, dir, midi)).not.toMatch(/##|bb/)
  })
})

describe('triads by ear', () => {
  const spelled = (...[quality, midi]: Parameters<typeof triadPrompt>) =>
    triadPrompt(quality, midi)
      .map((n) => n.note)
      .join(' ')

  it('stacks the triad up from its root, each note with its degree', () => {
    expect(triadPrompt('min', 57)).toEqual([
      { note: 'A', degree: '1', midi: 57 },
      { note: 'C', degree: 'b3', midi: 60 },
      { note: 'E', degree: '5', midi: 64 },
    ])
    expect(triadPrompt('dim', 50).map((n) => n.midi)).toEqual([50, 53, 56])
    expect(triadPrompt('aug', 55).map((n) => n.midi)).toEqual([55, 59, 63])
    expect(triadPrompt('maj', 59).map((n) => n.midi)).toEqual([59, 63, 66])
  })

  it('names a black-key root the way that needs the fewest accidentals, a minor tie with a sharp', () => {
    const black = [49, 51, 54, 56, 58]
    expect(black.map((m) => spelled('maj', m))).toEqual([
      'Db F Ab',
      'Eb G Bb',
      'F# A# C#',
      'Ab C Eb',
      'Bb D F',
    ])
    expect(black.map((m) => spelled('min', m))).toEqual([
      'C# E G#',
      'D# F# A#',
      'F# A C#',
      'G# B D#',
      'Bb Db F',
    ])
    expect(black.map((m) => spelled('dim', m))).toEqual(['C# E G', 'D# F# A', 'F# A C', 'G# B D', 'A# C# E'])
    expect(black.map((m) => spelled('aug', m))).toEqual(['Db F A', 'Eb G B', 'Gb Bb D', 'Ab C E', 'Bb D F#'])
  })
})
