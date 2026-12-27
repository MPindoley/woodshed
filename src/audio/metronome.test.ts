import { describe, expect, it } from 'vitest'
import { barStart, bpmAt, clickTimes, gridTime, type MetronomeConfig } from './metronome'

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

  it('silences every subdivision in backbeat mode', () => {
    const heard = (cfg: Partial<MetronomeConfig>) =>
      clickTimes({ ...base, backbeat: true, ...cfg }, 0, 1)
        .filter((c) => !c.silent)
        .map((c) => [c.beat, c.sub])
    expect(heard({ subdivision: 2 })).toEqual([
      [1, 0],
      [3, 0],
    ])
    expect(heard({ beats: 2, subdivision: 4 })).toEqual([[1, 0]])
  })

  it('the backbeat of 6/8 is its middle pulse, 8th 4', () => {
    const bar = clickTimes({ ...base, beats: 6, groups: [3, 3], subdivision: 2, backbeat: true }, 0, 1)
    expect(bar.filter((c) => !c.silent).map((c) => [c.beat, c.sub])).toEqual([[3, 0]])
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

  it('swing moves the off-beat 8th late: 50% is straight, 66.7% a triplet feel, 75% a dotted 8th', () => {
    const at = (swing: number) => clickTimes({ ...base, subdivision: 2, swing }, 0, 1).map((c) => c.time)
    // 120 bpm: a beat is 0.5 s.
    expect(at(50)).toEqual([0, 0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75])
    expect(at(75)).toEqual([0, 0.375, 0.5, 0.875, 1, 1.375, 1.5, 1.875])
    expect(at(200 / 3)[1]).toBeCloseTo(1 / 3, 12)
  })

  it('swing on 16ths moves the 2nd and 4th 16th of each beat; the & stays put', () => {
    const bar = clickTimes({ ...base, subdivision: 4, swing: 60 }, 0, 1)
    expect(bar.slice(0, 5).map((c) => c.time)).toEqual([0, 0.15, 0.25, 0.4, 0.5])
  })

  it('swing leaves quarters and triplets alone', () => {
    expect(clickTimes({ ...base, swing: 70 }, 0, 1).map((c) => c.time)).toEqual([0, 0.5, 1, 1.5])
    const trip = clickTimes({ ...base, subdivision: 3, swing: 70 }, 0, 1)
    trip.forEach((c, i) => expect(c.time).toBeCloseTo((i * 0.5) / 3, 12))
  })

  it('meters of 2 to 7 beats', () => {
    for (const beats of [2, 3, 5, 6, 7]) {
      const bar = clickTimes({ ...base, beats }, 0, 2)
      expect(bar).toHaveLength(2 * beats)
      expect(bar[beats]!.time).toBe(beats * 0.5)
      expect(bar.filter((c) => c.accent).map((c) => c.beat)).toEqual([0, 0])
    }
  })

  it('groupings accent the first click of each group: 6/8 as 3+3, 7/8 as 2+2+3', () => {
    const accents = (beats: number, groups: number[]) =>
      clickTimes({ ...base, beats, groups, subdivision: 2 }, 0, 1)
        .filter((c) => c.accent)
        .map((c) => [c.beat, c.sub])
    expect(accents(6, [3, 3])).toEqual([
      [0, 0],
      [3, 0],
    ])
    expect(accents(7, [2, 2, 3])).toEqual([
      [0, 0],
      [2, 0],
      [4, 0],
    ])
    // The accent switch turns the group accents off too.
    const quiet = clickTimes({ ...base, accent: false, beats: 6, groups: [3, 3] }, 0, 1)
    expect(quiet.some((c) => c.accent)).toBe(false)
  })

  it('gridTime is the time of any grid step, swing included (for sounds scheduled on the grid)', () => {
    const cfg = { ...base, subdivision: 4 as const, swing: 60 }
    const bars = clickTimes(cfg, 0, 3)
    bars.forEach((c, i) => expect(gridTime(cfg, i)).toBeCloseTo(c.time, 12))
    expect(gridTime(cfg, 48)).toBe(6)
  })
})
