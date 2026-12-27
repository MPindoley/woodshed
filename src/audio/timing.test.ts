import { describe, expect, it } from 'vitest'
import { calibrate, calibrationHint, histogram, offsetsMs, summarize } from './timing'

describe('timing against a grid', () => {
  const grid = [1, 1.5, 2, 2.5, 3]

  it('measures each hit against the nearest grid point, after removing the latency', () => {
    // Hits arrive 80 ms late from latency; the player is 10 ms late, 20 ms early, dead on.
    expect(offsetsMs([1.09, 1.56, 2.08], grid, 0.08).map((x) => Math.round(x))).toEqual([10, -20, 0])
  })

  it('ignores hits too far from any grid point to belong to one', () => {
    expect(offsetsMs([1.25, 5], grid, 0)).toEqual([])
  })

  it('reaches further when asked (calibration, where the latency itself is unknown)', () => {
    const slow = [0, 0.75, 1.5]
    expect(offsetsMs([0.22], slow, 0)).toEqual([])
    expect(offsetsMs([0.22], slow, 0, 0.35).map((x) => Math.round(x))).toEqual([220])
  })

  it('summarizes: mean, spread, and how many fall within ±30 ms', () => {
    const s = summarize([10, -20, 0, 40, -35])
    expect(s.mean).toBeCloseTo(-1, 6)
    expect(s.onTime).toBe(3)
    expect(s.early).toBe(1)
    expect(s.late).toBe(1)
    expect(s.spread).toBeGreaterThan(20)
  })
})

describe('latency calibration', () => {
  it('takes the median offset as the latency', () => {
    const hits = [82, 85, 79, 90, 84, 81, 86, 300, 83, 80, 85, 84]
    const c = calibrate(hits)
    expect(c.latencyMs).toBeCloseTo(84, 6)
    expect(c.ok).toBe(true)
  })

  it('asks to try again when the hits are too spread out or too few', () => {
    expect(calibrate([20, 90, 140, 60, 10, 120, 70, 30, 150, 50]).ok).toBe(false)
    expect(calibrate([80, 81, 82]).ok).toBe(false)
  })

  it('rejects hits that land before the clicks (playing ahead), allowing a few ms of anticipation', () => {
    expect(calibrate(Array(10).fill(-60)).ok).toBe(false)
    expect(calibrate(Array(10).fill(-8)).ok).toBe(true)
  })
})

describe('why a calibration measured nothing', () => {
  const hint = (heard: number, offsets: number[]) =>
    calibrationHint({ ...calibrate(offsets), heard, near: offsets.length })

  it('blames the level only when hits are missing', () => {
    expect(hint(5, [80, 82, 81, 84, 79])).toMatch(/^Heard 5 of 16 hits\. Turn the input up/)
    expect(hint(3, [])).toMatch(/^Heard 3 of 16 hits\. Turn the input up/)
  })

  it('says when the hits came through but far from the clicks', () => {
    expect(hint(16, [])).toMatch(/^Heard 16 hits, but none close to a click\./)
    expect(hint(16, [290, 295, 299])).toMatch(/^Heard 16 hits, but only 3 close to a click\./)
  })

  it('says when the hits ran ahead of the clicks or were too spread out', () => {
    expect(hint(16, Array(16).fill(-60))).toMatch(/about 60 ms before the clicks/)
    expect(hint(10, [20, 90, 140, 60, 10, 120, 70, 30, 150, 50])).toMatch(/spread over/)
  })
})

describe('rush-and-drag histogram', () => {
  it('counts hits in 10 ms bins from −100 to +100 ms', () => {
    const bins = histogram([-95, -31, -30, -1, 0, 9.9, 10, 29, 99])
    expect(bins).toHaveLength(20)
    // Bin i holds [−100 + 10i, −90 + 10i).
    expect(bins[0]).toBe(1)
    expect(bins[6]).toBe(1) // −31
    expect(bins[7]).toBe(1) // −30
    expect(bins[9]).toBe(1) // −1
    expect(bins[10]).toBe(2) // 0 and 9.9
    expect(bins[11]).toBe(1) // 10
    expect(bins[12]).toBe(1) // 29
    expect(bins[19]).toBe(1)
    expect(bins.reduce((a, b) => a + b, 0)).toBe(9)
  })

  it('puts hits past ±100 ms in the end bins, so every hit is drawn', () => {
    const bins = histogram([-400, -100, 100, 250])
    expect(bins[0]).toBe(2)
    expect(bins[19]).toBe(2)
  })
})
