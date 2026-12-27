import { describe, expect, it } from 'vitest'
import { doubleStops, embellishments } from './embellish'
import { scale } from './scales'
import { chart, voicings } from './voicings'

const openC = voicings('C', 'maj').find((v) => chart(v) === 'x32010')!.notes
const cMajor = scale('C', 'major')

describe('embellishments', () => {
  it('finds the C major scale notes within 2 frets of each string of open C', () => {
    const near = embellishments(openC, cMajor)
    expect(near.map((n) => [n.string, n.fret])).toEqual([
      [5, 2],
      [5, 5],
      [4, 0],
      [4, 3],
      [3, 2],
      [2, 0],
      [2, 3],
      [1, 1],
    ])
    expect(near.map((n) => n.degree)).toEqual(['7', '2', '2', '4', '6', '7', '2', '4'])
  })

  it('stays inside a smaller reach', () => {
    expect(embellishments(openC, cMajor, 1).map((n) => `${n.string}:${n.fret}`)).toEqual([
      '5:2',
      '4:3',
      '2:0',
      '1:1',
    ])
  })
})

describe('double stops', () => {
  const pairs = doubleStops(openC, cMajor)
  const name = (p: [{ note: string }, { note: string }]) => p.map((n) => n.note).join('+')

  it('offers 3rds on adjacent strings and 6ths with one string between', () => {
    for (const [lo, hi] of pairs) {
      const gap = hi.midi - lo.midi
      const strings = lo.string - hi.string
      expect(strings === 1 ? [3, 4] : [8, 9]).toContain(gap)
      expect([1, 2]).toContain(strings)
      expect(Math.abs(hi.fret - lo.fret)).toBeLessThanOrEqual(2)
    }
  })

  it('lists only pairs spelled as a 3rd or a 6th', () => {
    // G7b9: Ab and B sound like a minor 3rd but are an augmented 2nd, B and Eb a diminished 4th.
    const shape = voicings('G', '7b9')[0]!.notes
    const all = doubleStops(shape, scale('G', 'phrygian-dominant'), 4)
    expect(all.length).toBeGreaterThan(0)
    const letters = (a: string, b: string) => ('CDEFGAB'.indexOf(b[0]!) - 'CDEFGAB'.indexOf(a[0]!) + 7) % 7
    for (const [lo, hi] of all) {
      expect(letters(lo.note, hi.note), `${lo.note} + ${hi.note}`).toBe(lo.string - hi.string === 1 ? 2 : 5)
    }
  })

  it('includes C+E on the top two strings and E+C as a 6th on strings 4 and 2', () => {
    const names = pairs.map(name)
    expect(names).toContain('C+E')
    expect(pairs.find((p) => name(p) === 'E+C')!.map((n) => n.string)).toEqual([4, 2])
    expect(pairs).toHaveLength(16)
  })
})
