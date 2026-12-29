import { describe, expect, it } from 'vitest'
import { chord, QUALITIES, type QualityId } from './chords'
import { compShapes, type ShapeKind } from './comp-shapes'
import { TUNINGS } from './fretboard'
import { parseBars, realize } from './numbers'
import { PIECES } from './pieces'
import { playOrder } from './song'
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
  it('keep a color chord on the low strings too, near the chords around it', () => {
    expect(shapes('open', 'E:min F#:m7b5 B:7 E:min')).toEqual(['022000', '2x221x', 'x21202', '022000'])
    expect(shapes('open', 'G:maj9 A:m9 G:7b9 G#:dim7 G:7#9 G:add9 G:dim F:aug C:13 G:11')).toEqual([
      '3x4435',
      '5x5557',
      '3x3434',
      '4x343x',
      '3x3466',
      '355435',
      '3453xx',
      '1x322x',
      'x32355',
      '353535',
    ])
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
        expect(Math.max(...fretted), root + quality).toBeLessThanOrEqual(9)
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
  it('stay where they are when a chart goes round, instead of climbing the neck', () => {
    const round = (kind: ShapeKind) => shapes(kind, Array(6).fill('G C D G').join(' '))
    const again = ['xx543x', 'xx555x', 'xx777x', 'xx543x']
    for (const kind of ['triads', 'shells'] as const)
      expect(round(kind)).toEqual([
        ...['xx000x', 'xx201x', 'xx423x', 'xx543x'],
        ...[1, 2, 3, 4, 5].flatMap(() => again),
      ])
  })
  // Six rounds of the changes that used to climb, and the pieces as they are played.
  const LONG: [string, string, string][] = [
    ...(
      [
        ['C', '2-7 57 1maj7 1maj7'],
        ['A', '1 6- 4 5'],
        ['G', '1 6- 2- 5'],
        ['Eb', '1 4 5 6- 2- 57'],
        ['B', '1 4 5 1 7° 3-7 67 2ø 57b9 1maj9'],
        ['F#', '1 5sus4 5 4sus2 1+ 4add9 #4°7 1/5'],
        ['A', '1- b7 b6 57'],
      ] as const
    ).map(([tonic, text]): [string, string, string] => [
      `${text} in ${tonic}`,
      tonic,
      Array(6).fill(text).join(' '),
    ]),
  ]
  const charts = [
    ...LONG.map(([name, tonic, text]) => [name, realize(parseBars(text).flat(), tonic)] as const),
    ...PIECES.map(
      (p) =>
        [
          p.title,
          realize(
            playOrder(p.bars).flatMap((b) => [...p.bars[b]!.chords]),
            p.key.tonic,
          ),
        ] as const,
    ),
  ]
  it.each(charts)('stay under fret 9, with no jump over 5 frets: %s', (_, chords) => {
    for (const kind of ['triads', 'shells'] as const) {
      const all = compShapes(chords, kind).map((s) => s.map((n) => n.fret))
      all.forEach((frets, i) => {
        expect(Math.max(...frets), `${kind}, chord ${i + 1}`).toBeLessThanOrEqual(8)
        if (i) expect(Math.abs(Math.min(...frets) - Math.min(...all[i - 1]!))).toBeLessThanOrEqual(5)
      })
    }
  })
  it('stay low behind a capo, counted from it', () => {
    const chords = realize(parseBars(Array(6).fill('1 4 57 1').join(' ')).flat(), 'A')
    for (const kind of ['open', 'triads', 'shells'] as const)
      for (const s of compShapes(chords, kind, { capo: 2 })) {
        expect(Math.min(...s.map((n) => n.fret))).toBeGreaterThanOrEqual(2)
        expect(Math.max(...s.map((n) => n.fret))).toBeLessThanOrEqual(10)
      }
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
