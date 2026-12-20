import { describe, expect, it } from 'vitest'
import { barAt, holds } from './timed'

describe('timed run bars', () => {
  // 80 bpm in 4/4: 3 s a bar, the first step's downbeat at 10 s, 4 bars.
  const run = { t0: 10, bar: 3, count: 4 }

  it('puts a strum in the bar it falls in', () => {
    expect(barAt(run, 10)).toBe(0)
    expect(barAt(run, 12.5)).toBe(0)
    expect(barAt(run, 13.2)).toBe(1)
    expect(barAt(run, 19)).toBe(3)
  })

  it('counts a chord played up to an 8th of a bar early for the bar it leads into', () => {
    expect(barAt(run, 9.7)).toBe(0)
    expect(barAt(run, 12.7)).toBe(1)
    expect(barAt(run, 9.5)).toBeNull()
  })

  it('keeps the last bar whole, and nothing counts after the run', () => {
    expect(barAt(run, 21.9)).toBe(3)
    expect(barAt(run, 22)).toBeNull()
  })
})

describe('a bar holds its chord', () => {
  // G major on strings 4-3-2: G3 B3 D4.
  const G = [
    { note: 'G', midi: 55 },
    { note: 'B', midi: 59 },
    { note: 'D', midi: 62 },
  ]
  const spectrum = (midis: number[]) => {
    const semis = new Array<number>(128).fill(0)
    for (const m of midis) semis[m] = 1
    return semis
  }

  it('holds when the chord sounds', () => {
    expect(holds(spectrum([55, 59, 62]), G)).toBe(true)
  })

  it('does not hold for another chord, or for one note of it', () => {
    expect(holds(spectrum([57, 60, 64]), G)).toBe(false)
    expect(holds(spectrum([55]), G)).toBe(false)
    expect(holds(spectrum([]), G)).toBe(false)
  })
})
