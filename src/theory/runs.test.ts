import { describe, expect, it } from 'vitest'
import { joinedBoxes, positionRun, runPositions } from './runs'
import { MAJOR_KEYS, scale } from './scales'

const names = (xs: { note: string }[]) => xs.map((n) => n.note).join(' ')

describe('runPositions', () => {
  it('gives every major key five positions, up the neck, each at its lowest place', () => {
    for (const key of MAJOR_KEYS) {
      const ps = runPositions(key, 'major')
      expect(new Set(ps.map((p) => p.letter)).size).toBe(5)
      const lows = ps.map((p) => Math.min(...p.notes.map((n) => n.fret)))
      expect(lows).toEqual([...lows].sort((a, b) => a - b))
    }
  })
  it('stays above the capo', () => {
    for (const p of runPositions('G', 'major', { capo: 3 }))
      expect(Math.min(...p.notes.map((n) => n.fret))).toBeGreaterThanOrEqual(3)
  })
})

describe('positionRun', () => {
  const [c] = runPositions('C', 'major')
  const run = positionRun(c!.notes, 'C')

  it('starts and ends on the lowest root, up to the top note, down to the bottom one', () => {
    expect(run[0]!.degree).toBe('1')
    expect(run.at(-1)!.midi).toBe(run[0]!.midi)
    expect(names(run.slice(0, 8))).toBe('C D E F G A B C')
    const midis = c!.notes.map((n) => n.midi)
    expect(Math.max(...run.map((n) => n.midi))).toBe(Math.max(...midis))
    expect(Math.min(...run.map((n) => n.midi))).toBe(Math.min(...midis))
  })
  it('is all 8ths, one after another, and never the same pitch twice in a row', () => {
    for (const shape of ['straight', 'thirds', 'threes', 'fours'] as const)
      for (const p of runPositions('A', 'major')) {
        const r = positionRun(p.notes, 'A', shape)
        expect(r.map((n) => n.at)).toEqual(r.map((_, i) => 2 * i))
        expect(r.slice(0, -1).every((n, i) => n.dur === 2 && n.midi !== r[i + 1]!.midi)).toBe(true)
        const inKey = new Set(scale('A', 'major').map((n) => n.note))
        expect(r.every((n) => inKey.has(n.note))).toBe(true)
      }
  })
  it('plays the scale in 3rds, threes and fours', () => {
    const first = (shape: 'thirds' | 'threes' | 'fours', n: number) =>
      names(positionRun(c!.notes, 'C', shape).slice(0, n))
    expect(first('thirds', 8)).toBe('C E D F E G F A')
    expect(first('threes', 9)).toBe('C D E D E F E F G')
    expect(first('fours', 8)).toBe('C D E F D E F G')
  })
})

describe('joinedBoxes', () => {
  it('goes through the five boxes up the neck and back, changing box on the outer strings', () => {
    const run = joinedBoxes('A')
    expect(run[0]).toMatchObject({ note: 'A', string: 6, fret: 5 })
    expect(run.at(-1)).toMatchObject({ note: 'A', string: 6, fret: 5 })
    expect(Math.max(...run.map((n) => n.fret))).toBe(17)
    run.slice(1).forEach((n, i) => {
      const prev = run[i]!
      expect(Math.abs(n.midi - prev.midi)).toBeGreaterThan(0)
      // One scale step at a time: no jump anywhere on the way.
      expect(Math.abs(n.midi - prev.midi)).toBeLessThanOrEqual(3)
      expect(Math.abs(n.string - prev.string)).toBeLessThanOrEqual(1)
    })
  })
  it('fits every key on 22 frets, from the lowest box that lets all five fit', () => {
    for (const key of MAJOR_KEYS)
      for (const capo of [0, 2]) {
        const run = joinedBoxes(key, { capo })
        const frets = run.map((n) => n.fret)
        expect(run.length).toBeGreaterThan(90)
        expect(Math.min(...frets)).toBeGreaterThanOrEqual(capo)
        expect(Math.max(...frets)).toBeLessThanOrEqual(22)
      }
  })
})
