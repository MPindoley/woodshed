import { describe, expect, it } from 'vitest'
import { bluesBoxes, cagedShapes, pentatonicBoxes, scalePositions, threeNps } from './caged'
import { chart } from './voicings'
import type { FretNote } from './types'

/** Frets grouped by string, low E first: '2-3-5 / 2-3-5 / …'. */
const layout = (notes: FretNote[]) =>
  [6, 5, 4, 3, 2, 1]
    .map((s) =>
      notes
        .filter((n) => n.string === s)
        .map((n) => n.fret)
        .join('-'),
    )
    .join(' / ')

describe('CAGED chord shapes', () => {
  const g = cagedShapes('G', 'major')

  it.each([
    ['E', '355433'],
    ['D', 'xx5787'],
    ['C', 'x-10-9-7-8-7'],
    ['A', 'x-10-12-12-12-10'],
    ['G', '320003'],
  ])('G major %s shape = %s', (letter, expected) => {
    expect(g.filter((s) => s.letter === letter).map((v) => chart(v))).toContain(expected)
  })

  it('climbs the neck in CAGED order', () => {
    expect(g.map((s) => s.letter)).toEqual(['G', 'E', 'D', 'C', 'A', 'G', 'E', 'D', 'C'])
  })

  it.each([
    ['A', 'minor', 'E', '577555'],
    ['A', 'minor', 'A', 'x02210'],
    ['D', 'minor', 'D', 'xx0231'],
    ['C', 'major', 'C', 'x32010'],
    ['C', 'major', 'A', 'x35553'],
  ] as const)('%s %s %s shape includes %s', (root, quality, letter, expected) => {
    expect(
      cagedShapes(root, quality)
        .filter((s) => s.letter === letter)
        .map((v) => chart(v)),
    ).toContain(expected)
  })

  it('labels chord tones from the chord root', () => {
    const e = g.find((s) => s.letter === 'E')!
    expect(e.notes.map((n) => n.degree)).toEqual(['1', '5', '1', '3', '5', '1'])
  })
})

describe('pentatonic boxes', () => {
  const am = pentatonicBoxes('A', 'minor')
  const box = (n: number) => layout(am.find((b) => b.number === n)!.notes)

  it('A minor box 1 is the 5th-fret box', () => {
    expect(box(1)).toBe('5-8 / 5-7 / 5-7 / 5-7 / 5-8 / 5-8')
  })

  it('A minor box 2', () => {
    expect(box(2)).toBe('8-10 / 7-10 / 7-10 / 7-9 / 8-10 / 8-10')
  })

  it('boxes 1 to 5 are the E D C A G shapes', () => {
    const letters = [1, 2, 3, 4, 5].map((n) => am.find((b) => b.number === n)!.letter)
    expect(letters).toEqual(['E', 'D', 'C', 'A', 'G'])
  })

  it('E minor box 1 sits at the nut', () => {
    expect(layout(pentatonicBoxes('E', 'minor').find((b) => b.number === 1)!.notes)).toBe(
      '0-3 / 0-2 / 0-2 / 0-2 / 0-3 / 0-3',
    )
  })

  it('G major box 1 starts on the root on low E', () => {
    expect(layout(pentatonicBoxes('G', 'major').find((b) => b.number === 1)!.notes)).toBe(
      '3-5 / 2-5 / 2-5 / 2-4 / 3-5 / 3-5',
    )
  })

  it('repeats each box an octave up when it fits', () => {
    expect(am.filter((b) => b.number === 1).map((b) => b.notes[0]!.fret)).toEqual([5, 17])
  })
})

describe('7-note scale positions', () => {
  const pos = (root: string, id: Parameters<typeof scalePositions>[1], letter: string, i = 0) =>
    layout(scalePositions(root, id).filter((p) => p.letter === letter)[i]!.notes)

  it('G major E shape', () => {
    expect(pos('G', 'major', 'E')).toBe('2-3-5 / 2-3-5 / 2-4-5 / 2-4-5 / 3-5 / 2-3-5')
  })

  it('G major A shape', () => {
    expect(pos('G', 'major', 'A')).toBe('10-12 / 9-10-12 / 9-10-12 / 9-11-12 / 10-12-13 / 10-12')
  })

  it('G major D shape', () => {
    expect(pos('G', 'major', 'D')).toBe('5-7-8 / 5-7 / 4-5-7 / 4-5-7 / 5-7-8 / 5-7-8')
  })

  it('open C major uses the open strings', () => {
    expect(pos('C', 'major', 'C')).toBe('0-1-3 / 0-2-3 / 0-2-3 / 0-2 / 0-1-3 / 0-1-3')
  })

  it('open G major reaches the 4th fret for F#', () => {
    expect(pos('G', 'major', 'G')).toBe('0-2-3 / 0-2-3 / 0-2-4 / 0-2 / 0-1-3 / 0-2-3')
  })

  it('A natural minor E shape (minor shapes for minor scales)', () => {
    expect(pos('A', 'natural-minor', 'E')).toBe('5-7-8 / 5-7-8 / 5-7 / 4-5-7 / 5-6-8 / 5-7-8')
  })

  it('every position plays each pitch once, rising', () => {
    for (const p of scalePositions('Eb', 'dorian')) {
      const midis = p.notes.map((n) => n.midi)
      expect(midis).toEqual([...midis].sort((a, b) => a - b))
      expect(new Set(midis).size).toBe(midis.length)
    }
  })
})

describe('3 notes per string', () => {
  it('G major pattern 1 starts on G at fret 3', () => {
    expect(layout(threeNps('G', 'major').find((p) => p.number === 1)!.notes)).toBe(
      '3-5-7 / 3-5-7 / 4-5-7 / 4-5-7 / 5-7-8 / 5-7-8',
    )
  })

  it('has seven patterns', () => {
    expect(new Set(threeNps('G', 'major').map((p) => p.number))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7]))
  })
})

describe('blues boxes', () => {
  const at = (notes: FretNote[], degree: string) =>
    notes.filter((n) => n.degree === degree).map((n) => [n.string, n.fret])

  it('A blues box 1 adds the b5 (Eb) on the A string 6th fret and the G string 8th fret', () => {
    const box = bluesBoxes('A', 'minor').find((b) => b.number === 1)!
    expect(at(box.notes, 'b5')).toEqual([
      [5, 6],
      [3, 8],
    ])
    expect(box.notes.find((n) => n.degree === 'b5')!.note).toBe('Eb')
  })

  it('A major blues box 1 adds the b3 (C) on the G string 5th fret and keeps the box', () => {
    const box = bluesBoxes('A', 'major').find((b) => b.number === 1)!
    expect(at(box.notes, 'b3')).toEqual([[3, 5]])
    expect(box.notes.filter((n) => n.degree !== 'b3')).toEqual(
      pentatonicBoxes('A', 'major').find((b) => b.number === 1)!.notes,
    )
  })
})
