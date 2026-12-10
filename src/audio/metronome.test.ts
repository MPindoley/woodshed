import { describe, expect, it } from 'vitest'
import { barStart, bpmAt, clickTimes, type MetronomeConfig } from './metronome'

const base: MetronomeConfig = { bpm: 120, beats: 4, subdivision: 1, accent: true, backbeat: false }

describe('metronome click times', () => {
  it('does not drift: beat 1200 at 120 bpm lands at exactly 600 s', () => {
    const [first] = clickTimes(base, 300, 301)
    expect(first!.time).toBe(600)
    expect(clickTimes(base, 0, 300).at(-1)!.time).toBe(599.5)
  })

  it('accents beat 1 and spaces subdivisions evenly', () => {
    const bar = clickTimes({ ...base, subdivision: 3 }, 0, 1)
    expect(bar).toHaveLength(12)
    bar.forEach((c, i) => expect(c.time).toBeCloseTo((i * 0.5) / 3, 12))
    expect(bar.filter((c) => c.accent).map((c) => c.time)).toEqual([0])
    expect(bar.filter((c) => c.sub > 0)).toHaveLength(8)
  })

  it('clicks only on 2 and 4 in backbeat mode', () => {
    const bar = clickTimes({ ...base, backbeat: true }, 0, 1)
    expect(bar.filter((c) => !c.silent).map((c) => c.beat)).toEqual([1, 3])
    // The silent beats stay in the grid, so timing is still measured against them.
    expect(bar).toHaveLength(4)
  })

  it('keeps silent subdivisions in the grid (constant motion clicks quarters, measures 16ths)', () => {
    const bar = clickTimes({ ...base, subdivision: 4, silentSubs: true }, 0, 1)
    expect(bar).toHaveLength(16)
    expect(bar.filter((c) => !c.silent).map((c) => c.beat)).toEqual([0, 1, 2, 3])
  })

  it('gap click: plays 2 bars, drops out for 1, repeats', () => {
    const clicks = clickTimes({ ...base, gap: { on: 2, off: 1 } }, 0, 6)
    const silentBars = [...new Set(clicks.filter((c) => c.silent).map((c) => c.bar))]
    expect(silentBars).toEqual([2, 5])
  })

  it('ramp: +4 bpm every 2 bars, stopping at the target', () => {
    const cfg = { ...base, bpm: 60, ramp: { step: 4, every: 2, to: 68 } }
    expect([0, 1, 2, 3, 4, 5, 6, 20].map((b) => bpmAt(cfg, b))).toEqual([60, 60, 64, 64, 68, 68, 68, 68])
    // Bars 0-1 at 60 bpm (4 s each), bars 2-3 at 64 bpm (3.75 s each).
    expect(barStart(cfg, 2)).toBe(8)
    expect(barStart(cfg, 4)).toBeCloseTo(15.5, 12)
    expect(clickTimes(cfg, 2, 3).map((c) => c.time)).toEqual([8, 8.9375, 9.875, 10.8125])
  })

  it('ramps down too, and never below the target', () => {
    const cfg = { ...base, bpm: 100, ramp: { step: -10, every: 1, to: 80 } }
    expect([0, 1, 2, 3, 9].map((b) => bpmAt(cfg, b))).toEqual([100, 90, 80, 80, 80])
  })
})
