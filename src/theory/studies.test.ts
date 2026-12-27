import { describe, expect, it } from 'vitest'
import { scale } from './scales'
import { STUDY, studyNotes } from './studies'

const all = studyNotes()
const bar = (b: number) => all.filter((n) => Math.floor(n.at / 16) === b)
const names = (b: number) => bar(b).map((n) => n.note)

describe('the first study', () => {
  it('is sixteen full bars on the 16th grid, in four parts of four', () => {
    expect(STUDY.parts).toHaveLength(4)
    expect(Math.max(...all.map((n) => n.at + n.dur))).toBe(16 * 16)
    for (let b = 0; b < 16; b++) expect(bar(b).reduce((s, n) => s + n.dur, 0)).toBe(16)
    expect(studyNotes([2])[0]!.at).toBe(0)
  })
  it('reads as written: quarters, 8ths and a half to close, home in G', () => {
    expect(names(0)).toEqual(['G', 'B', 'D', 'G', 'D'])
    expect(bar(0).map((n) => n.dur)).toEqual([4, 2, 2, 4, 4])
    expect(names(3)).toEqual(['B', 'A', 'G'])
    expect(names(8)).toEqual(['E', 'G', 'B', 'G', 'E', 'B'])
    expect(new Set(all.map((n) => n.dur))).toEqual(new Set([2, 4, 8]))
  })
  it('has the shape A A′ B A: the tune comes back, A′ stops on the 5, the end is the 1', () => {
    const [a, a2, , a3] = [0, 1, 2, 3].map((p) => studyNotes([p]))
    expect(a3).toEqual(a)
    expect([4, 5, 6, 7].map((b) => names(b).join(' '))).toEqual([
      'B G B D G D',
      'E D C D E G',
      'F# E D C E',
      'D C A D',
    ])
    expect(a2!.at(-1)!.degree).toBe('5')
    expect(all.at(-1)).toMatchObject({ note: 'G', degree: '1' })
  })
  it('stays in the key and under the hand: no bar spans more than 4 frets, none past the 5th', () => {
    const key = new Set(scale(STUDY.tonic, 'major').map((n) => n.note))
    expect(all.every((n) => key.has(n.note))).toBe(true)
    for (let b = 0; b < 16; b++) {
      const frets = bar(b).map((n) => n.fret)
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4)
      expect(Math.max(...frets)).toBeLessThanOrEqual(5)
    }
  })
  it('never plays one pitch twice in a row, so the mic can tell the notes apart', () => {
    all.slice(1).forEach((n, i) => expect(n.midi).not.toBe(all[i]!.midi))
  })
})
