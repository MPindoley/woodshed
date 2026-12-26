import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { chord } from './chords'
import { TUNINGS } from './fretboard'
import { chordsInScale, MAJOR_KEYS } from './scales'
import { STRING_SETS, TRIAD_QUALITIES, triads, type Inversion, type StringSet, climb } from './triads'
import type { FretNote } from './types'

const frets = (vs: FretNote[][]) => vs.map((v) => v.map((n) => n.fret).join('-'))

describe('triads', () => {
  it('C major 2nd inversion on strings 4-3-2 is 5-5-5 and 17-17-17', () => {
    const vs = triads('C', 'maj', 2, '4-3-2')
    expect(frets(vs)).toEqual(['5-5-5', '17-17-17'])
    expect(vs[0]).toEqual([
      { string: 4, fret: 5, midi: 55, note: 'G', degree: '5' },
      { string: 3, fret: 5, midi: 60, note: 'C', degree: '1' },
      { string: 2, fret: 5, midi: 64, note: 'E', degree: '3' },
    ])
  })

  it('A minor root position on 5-4-3 has only the 12th-fret shape', () => {
    expect(frets(triads('A', 'min', 0, '5-4-3'))).toEqual(['12-10-9'])
  })

  it.each([
    ['C', 'maj', 0, '3-2-1', ['5-5-3', '17-17-15']],
    ['G', 'maj', 1, '6-5-4', ['7-5-5', '19-17-17']],
    ['B', 'dim', 0, '4-3-2', ['9-7-6', '21-19-18']],
    ['C', 'aug', 0, '3-2-1', ['5-5-4', '17-17-16']],
    ['F', 'maj', 1, '3-2-1', ['2-1-1', '14-13-13']],
  ] as const)('%s %s inversion %s on %s', (root, q, inv, set, expected) => {
    expect(frets(triads(root, q, inv, set))).toEqual(expected)
  })

  it('keeps the 5-fret diminished shapes the triad target needs', () => {
    expect(frets(triads('B', 'dim', 0, '6-5-4'))).toEqual(['7-5-3', '19-17-15'])
  })

  it('works in DADGAD', () => {
    expect(frets(triads('D', 'maj', 0, '3-2-1', { tuning: TUNINGS.dadgad }))).toContain('7-9-7')
  })

  it('respects the capo', () => {
    expect(frets(triads('C', 'maj', 0, '3-2-1', { capo: 5 }))).toEqual(['17-17-15'])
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

describe('climbing the diatonic triads', () => {
  const f = (v: { notes: { fret: number }[] }) => v.notes.map((n) => n.fret).join('-')

  it('climbs all seven chords of C major up strings 4-3-2, from the lowest one that fits', () => {
    const steps = climb({ tonic: 'C', mode: 'major' }, '4-3-2', 0)
    expect(steps.map((c) => `${c.symbol} ${f(c)}`)).toEqual([
      'Em 2-0-0',
      'F 3-2-1',
      'G 5-4-3',
      'Am 7-5-5',
      'Bdim 9-7-6',
      'C 10-9-8',
      'Dm 12-10-10',
    ])
  })

  it('has all seven in scale order in every key, set and inversion, by fret 14 (15 in two)', () => {
    const over: string[] = []
    for (const tonic of MAJOR_KEYS)
      for (const set of Object.keys(STRING_SETS) as StringSet[])
        for (const inversion of [0, 1, 2] as const) {
          const steps = climb({ tonic, mode: 'major' }, set, inversion)
          const scale = chordsInScale(tonic, 'major').map((c) => c.symbol)
          const from = scale.indexOf(steps[0]!.symbol)
          expect(steps.map((c) => c.symbol)).toEqual([...scale.slice(from), ...scale.slice(0, from)])
          steps.slice(1).forEach((c, i) => expect(c.notes[0]!.midi).toBeGreaterThan(steps[i]!.notes[0]!.midi))
          const top = Math.max(...steps.flatMap((c) => c.notes.map((n) => n.fret)))
          if (top > 14) over.push(`${tonic} ${set} ${inversion}: ${top}`)
        }
    expect(over).toEqual(['Db 5-4-3 0: 15', 'Ab 6-5-4 0: 15'])
  })

  it('names the chords of a minor key', () => {
    const steps = climb({ tonic: 'A', mode: 'minor' }, '6-5-4', 1)
    expect(steps).toHaveLength(7)
    const a = steps.find((c) => c.root === 'A')!
    expect(a.notes.map((n) => n.note).join(' ')).toBe('C E A')
  })
})
