import { describe, expect, it } from 'vitest'
import { chord, QUALITIES, type QualityId } from './chords'
import { compShapes, type ShapeKind } from './comp-shapes'
import { TUNINGS } from './fretboard'
import type { FretNote } from './types'
import { motion } from './voice-leading'
import { chart } from './voicings'

const charted = (notes: FretNote[], capo = 0) =>
  chart({ frets: [6, 5, 4, 3, 2, 1].map((s) => notes.find((n) => n.string === s)?.fret ?? null) }, capo)
const shapes = (kind: ShapeKind, chords: string, opts = {}) =>
  compShapes(
    chords.split(' ').map((c) => {
      const [, root, quality] = /^([A-G][b#]?):?(.*)$/.exec(c)!
      return { root: root!, quality: (quality || 'maj') as QualityId }
    }),
    kind,
    opts,
  ).map((s) => charted(s, 'capo' in opts ? Number(opts.capo) : 0))

describe('shapes to comp a chart with', () => {
  it('are the open chords everyone knows, and barre chords where there is none', () => {
    expect(shapes('open', 'G C D E:min A:min D:min E A')).toEqual([
      '320003',
      'x32010',
      'xx0232',
      '022000',
      'x02210',
      'xx0231',
      '022100',
      'x02220',
    ])
    expect(shapes('open', 'F B:min Bb F#:min Ab C#:min')).toEqual([
      '133211',
      'x24432',
      'x13331',
      '244222',
      '466544',
      'x46654',
    ])
    expect(shapes('open', 'G:7 C:7 D:7 E:7 A:7 B:7 F:7 C:maj7 A:m7 D:sus4 A:sus2')).toEqual([
      '320001',
      'x32310',
      'xx0212',
      '020100',
      'x02020',
      'x21202',
      '131211',
      'x32000',
      'x02010',
      'xx0233',
      'x02200',
    ])
  })
  it('are open again behind a capo', () => {
    expect(shapes('open', 'A D F#:min Bb', { capo: 2 })).toEqual(['320003', 'x32010', '022000', '466544'])
  })
  it('hold the chord’s own notes, root lowest, for every quality in every key', () => {
    for (const quality of Object.keys(QUALITIES) as QualityId[])
      for (const root of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
        const [notes] = compShapes([{ root, quality }], 'open')
        const own = chord(root, quality).notes
        expect(notes!.length).toBeGreaterThanOrEqual(4)
        expect(notes![0]).toMatchObject({ note: root, degree: '1' })
        for (const n of notes!) expect(own).toContainEqual({ note: n.note, degree: n.degree })
        // What names the chord is in it.
        for (const { degree } of own.filter(
          (n) => !(QUALITIES[quality].optional as string[]).includes(n.degree),
        ))
          expect([root, quality, notes!.map((n) => n.degree)]).toEqual([
            root,
            quality,
            expect.arrayContaining([degree]),
          ])
        const fretted = notes!.map((n) => n.fret).filter(Boolean)
        expect(Math.max(...fretted) - Math.min(...fretted)).toBeLessThanOrEqual(3)
      }
  })
  it('lead triads on strings 4-3-2, a 7th chord as its triad, a sus as a sus', () => {
    const triads = compShapes(
      [
        { root: 'G', quality: 'maj' },
        { root: 'C', quality: '9' },
        { root: 'D', quality: 'sus4' },
        { root: 'E', quality: 'm7' },
        { root: 'G', quality: 'maj' },
      ],
      'triads',
    )
    expect(triads.map((t) => t.map((n) => n.string))).toEqual(new Array(5).fill([4, 3, 2]))
    expect(triads.map((t) => t.map((n) => n.degree).sort())).toEqual([
      ['1', '3', '5'],
      ['1', '3', '5'],
      ['1', '4', '5'],
      ['1', '5', 'b3'],
      ['1', '3', '5'],
    ])
    // Each chord a small move from the last.
    triads.slice(1).forEach((t, i) => expect(motion(triads[i]!, t).largest).toBeLessThanOrEqual(3))
  })
  it('put shells on strings 6-4-3 and 5-4-3, near each other: 1 3 7 of a 2- 5 1', () => {
    const shells = compShapes(
      [
        { root: 'A', quality: 'm7' },
        { root: 'D', quality: '9' },
        { root: 'G', quality: 'maj7' },
      ],
      'shells',
    )
    expect(shells.map((s) => charted(s))).toEqual(['5x55xx', 'x545xx', '3x44xx'])
    expect(shells.map((s) => s.map((n) => n.degree))).toEqual([
      ['1', 'b7', 'b3'],
      ['1', '3', 'b7'],
      ['1', '7', '3'],
    ])
  })
  it('show a chord with no 7th as its triad among the shells', () => {
    const [c] = compShapes([{ root: 'C', quality: 'maj' }], 'shells')
    expect(c!.map((n) => n.degree).sort()).toEqual(['1', '3', '5'])
  })
  it('still finds a shape in another tuning', () => {
    const [d] = compShapes([{ root: 'D', quality: 'maj' }], 'open', { tuning: TUNINGS['open-g'] })
    expect(d![0]).toMatchObject({ note: 'D' })
    for (const n of d!) expect(['1', '3', '5']).toContain(n.degree)
  })
})
