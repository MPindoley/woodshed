import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { chord } from './chords'
import { TUNINGS } from './fretboard'
import { STRING_SETS, TRIAD_QUALITIES, triads, type Inversion } from './triads'
import type { FretNote } from './types'

const frets = (vs: FretNote[][]) => vs.map((v) => v.map((n) => n.fret).join('-'))

describe('triads', () => {
  it('C major 2nd inversion on strings 2-3-4 is 5-5-5 and 17-17-17', () => {
    const vs = triads('C', 'maj', 2, '2-3-4')
    expect(frets(vs)).toEqual(['5-5-5', '17-17-17'])
    expect(vs[0]).toEqual([
      { string: 4, fret: 5, midi: 55, note: 'G', degree: '5' },
      { string: 3, fret: 5, midi: 60, note: 'C', degree: '1' },
      { string: 2, fret: 5, midi: 64, note: 'E', degree: '3' },
    ])
  })

  it('A minor root position on 3-4-5 has only the 12th-fret shape', () => {
    expect(frets(triads('A', 'min', 0, '3-4-5'))).toEqual(['12-10-9'])
  })

  it.each([
    ['C', 'maj', 0, '1-2-3', ['5-5-3', '17-17-15']],
    ['G', 'maj', 1, '4-5-6', ['7-5-5', '19-17-17']],
    ['B', 'dim', 0, '2-3-4', ['9-7-6', '21-19-18']],
    ['C', 'aug', 0, '1-2-3', ['5-5-4', '17-17-16']],
    ['F', 'maj', 1, '1-2-3', ['2-1-1', '14-13-13']],
  ] as const)('%s %s inversion %s on %s', (root, q, inv, set, expected) => {
    expect(frets(triads(root, q, inv, set))).toEqual(expected)
  })

  it('keeps the 5-fret diminished shapes the triad target needs', () => {
    expect(frets(triads('B', 'dim', 0, '4-5-6'))).toEqual(['7-5-3', '19-17-15'])
  })

  it('works in DADGAD', () => {
    expect(frets(triads('D', 'maj', 0, '1-2-3', { tuning: TUNINGS.dadgad }))).toContain('7-9-7')
  })

  it('respects the capo', () => {
    expect(frets(triads('C', 'maj', 0, '1-2-3', { capo: 5 }))).toEqual(['17-17-15'])
  })

  it('every triad on every string set is close position with the right bass', () => {
    const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    for (const root of roots)
      for (const q of TRIAD_QUALITIES)
        for (const inv of [0, 1, 2] as Inversion[])
          for (const set of Object.keys(STRING_SETS) as (keyof typeof STRING_SETS)[]) {
            const vs = triads(root, q, inv, set)
            expect(vs.length, `${root} ${q} ${inv} ${set}`).toBeGreaterThan(0)
            for (const v of vs) {
              const [lo, mid, hi] = v.map((n) => n.midi) as [number, number, number]
              expect(lo < mid && mid < hi && hi - lo < 12).toBe(true)
              expect(v[0]!.degree).toBe(chord(root, q).notes[inv]!.degree)
              expect(Note.chroma(v[0]!.note)).toBe(v[0]!.midi % 12)
              const fretted = v.map((n) => n.fret).filter((f) => f > 0)
              // Root-position diminished triads off the B string reach 5 frets (e.g. 15-13-11); nothing wider.
              expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(4)
            }
          }
  })
})
