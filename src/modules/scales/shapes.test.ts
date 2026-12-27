import { describe, expect, it } from 'vitest'
import { scale } from '../../theory/scales'
import { boxClimb, mixPartner, scaleName, shapesFor } from './shapes'

describe('scale shapes', () => {
  it('lists the A minor pentatonic boxes up the neck, box 1 at the 5th fret', () => {
    const { positions, nps } = shapesFor('A', 'minor-pentatonic')
    const box1 = positions.find((p) => p.name.startsWith('Box 1'))!
    expect(box1.name).toBe('Box 1 (E shape) · from fret 5')
    expect(box1.short).toBe('Box 1 · E')
    expect(box1.window).toEqual([5, 8])
    positions.slice(1).forEach((p, i) => expect(p.window[0]).toBeGreaterThanOrEqual(positions[i]!.window[0]))
    expect(nps).toEqual([])
  })

  it('gives 7-note scales CAGED positions and 3NPS patterns, named from the capo', () => {
    const { positions, nps } = shapesFor('G', 'major', { capo: 3 })
    expect(positions.every((p) => p.window[0] >= 3)).toBe(true)
    expect(nps.length).toBeGreaterThan(0)
    expect(positions[0]!.name).toMatch(/position · from fret \d+$/)
    expect(positions[0]!.short).toMatch(/^[CAGED] shape$/)
    expect(nps[0]!.short).toMatch(/^Pattern [1-7]$/)
  })

  it.each([
    'whole-half-diminished',
    'half-whole-diminished',
    'whole-tone',
    'minor-pentatonic-3',
    'phrygian-dominant',
  ] as const)('draws %s in every position, with 3NPS patterns only for 7 notes', (id) => {
    const names = scale('A', id).map((n) => n.note)
    const { positions, nps } = shapesFor('A', id)
    expect(positions.length).toBeGreaterThan(0)
    for (const p of positions) {
      expect(new Set(p.notes.map((n) => n.note))).toEqual(new Set(names))
      expect(p.window[1] - p.window[0]).toBeLessThanOrEqual(4)
      const midis = p.notes.map((n) => n.midi)
      expect(new Set(midis).size).toBe(midis.length)
    }
    expect(nps.length > 0).toBe(names.length === 7)
  })

  it('mixes minor and major pentatonic', () => {
    expect(mixPartner('blues')).toBe('major-pentatonic')
    expect(mixPartner('major-blues')).toBe('minor-pentatonic')
    expect(mixPartner('dorian')).toBeUndefined()
  })

  it('names scales as in a sentence, modes with their capital', () => {
    expect(scaleName('A', 'minor-pentatonic')).toBe('A minor pentatonic')
    expect(scaleName('C', 'major')).toBe('C major (Ionian)')
    expect(scaleName('D', 'dorian')).toBe('D Dorian')
    expect(scaleName('E', 'blues')).toBe('E blues (minor pentatonic + b5)')
    expect(scaleName('G', 'harmonic-minor')).toBe('G harmonic minor')
    expect(scaleName('B', 'whole-half-diminished')).toBe('B whole-half diminished')
  })
})

describe('box climb', () => {
  const frets = (steps: ReturnType<typeof boxClimb>) =>
    steps.map((s) => `${s.string}${s.up ? '↑' : '↓'} ${s.notes.map((n) => n.fret).join('-')}`)

  it('climbs A minor box 2 string by string from the low E, then back down', () => {
    expect(frets(boxClimb('A', 'minor', 2))).toEqual([
      '6↑ 8-10',
      '5↑ 7-10',
      '4↑ 7-10',
      '3↑ 7-9',
      '2↑ 8-10',
      '1↑ 8-10',
      '1↓ 10-8',
      '2↓ 10-8',
      '3↓ 9-7',
      '4↓ 10-7',
      '5↓ 10-7',
      '6↓ 10-8',
    ])
  })

  it('takes the lowest place on the neck, spelled for the key', () => {
    const e = boxClimb('E', 'minor', 1)
    expect(e[0]!.notes.map((n) => `${n.note} ${n.degree}`)).toEqual(['E 1', 'G b3'])
    expect(e[0]!.notes[0]!.fret).toBe(0)
    expect(boxClimb('G', 'major', 1)[0]!.notes.map((n) => n.fret)).toEqual([3, 5])
  })
})
