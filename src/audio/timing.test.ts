import { describe, expect, it } from 'vitest'
import { calibrate, offsetsMs, summarize } from './timing'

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
