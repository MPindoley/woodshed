import { describe, expect, it } from 'vitest'
import { seeded } from './phrases'
import { findPulse, onGrid, type HeardTone } from './pulse'

/** Notes at beats of a tempo: [midi, beat, length in beats], each up to `off` seconds early or late. */
function hum(bpm: number, notes: [number, number, number][], off = 0, t0 = 3): HeardTone[] {
  const rnd = seeded(7)
  const beat = 60 / bpm
  return notes.map(([midi, at, dur]) => {
    const start = t0 + at * beat + (rnd() * 2 - 1) * off
    return { midi, start, end: start + dur * beat * 0.9 }
  })
}

// Original tunes.
const TUNE: [number, number, number][] = [
  [60, 0, 1],
  [62, 1, 1],
  [64, 2, 1.5],
  [62, 3.5, 0.5],
  [67, 4, 2],
  [65, 6, 1],
  [64, 7, 1],
  [62, 8, 1],
  [60, 9, 0.5],
  [62, 9.5, 0.5],
  [64, 10, 2],
  [60, 12, 4],
]

describe('findPulse', () => {
  it('finds the tempo of a steady tune', () => {
    for (const bpm of [72, 80, 96, 108, 120]) {
      const p = findPulse(hum(bpm, TUNE))!
      expect(Math.abs(p.bpm - bpm), `${bpm}`).toBeLessThanOrEqual(1)
      expect(p.first).toBeCloseTo(3, 1)
      expect(p.sure).toBeGreaterThan(0.8)
    }
  })
  it('forgives a hum that is up to 40 ms off the beat', () => {
    const p = findPulse(hum(92, TUNE, 0.04))!
    expect(Math.abs(p.bpm - 92)).toBeLessThanOrEqual(2)
    expect(Math.abs(p.first - 3)).toBeLessThan(0.08)
  })
  it('hears a pickup as leading to the bar', () => {
    const pickup = hum(100, [[55, -1, 1], ...TUNE], 0, 3)
    expect(findPulse(pickup)!.first).toBeCloseTo(3, 1)
  })
  it('is unsure of notes without a beat', () => {
    const rnd = seeded(3)
    let t = 0
    const loose = Array.from({ length: 14 }, () => {
      const start = (t += 0.2 + rnd() * 1.1)
      return { midi: 60, start, end: start + 0.2 }
    })
    expect(findPulse(loose)!.sure).toBeLessThan(0.6)
  })
  it('says nothing about fewer than three notes', () => {
    expect(findPulse(hum(90, TUNE.slice(0, 2)))).toBeNull()
  })
})

describe('onGrid', () => {
  it('puts the notes on 16ths, joined where only a breath parts them', () => {
    const p = { bpm: 92, first: 3 }
    const grid = TUNE.map(([midi, at, dur]) => ({ midi, at: at * 4, dur: dur * 4 }))
    // Nothing follows the last note, so it ends where it was let go.
    grid.at(-1)!.dur = 14
    expect(onGrid(hum(92, TUNE, 0.03), p)).toEqual(grid)
  })
  it('keeps a real rest, a pickup, and one note a step', () => {
    const p = { bpm: 60, first: 1 }
    expect(
      onGrid(
        [
          { midi: 59.8, start: 0.5, end: 0.95 },
          { midi: 62.3, start: 1, end: 1.5 },
          { midi: 64, start: 3, end: 3.05 },
          { midi: 65, start: 3.08, end: 3.9 },
        ],
        p,
      ),
    ).toEqual([
      { midi: 60, at: -2, dur: 2 },
      { midi: 62, at: 0, dur: 2 },
      { midi: 65, at: 8, dur: 1 },
    ])
  })
})
