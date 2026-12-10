import { describe, expect, it } from 'vitest'
import type { Pitch } from './pitch'
import { level } from './level'
import { noteTracker } from './notes'

const p = (midi: number, clarity = 0.97): Pitch => ({ freq: 0, midi, cents: 0, clarity })

describe('stable-note tracker', () => {
  const feed = (frames: (Pitch | null)[], onsets: number[] = []) => {
    const track = noteTracker()
    return frames.map((f, i) => track(f, onsets.includes(i))?.midi ?? null).filter((m) => m !== null)
  }

  it('reports a held note once, after two steady hops', () => {
    expect(feed([p(57), p(57), p(57), p(57)])).toEqual([57])
  })

  it('ignores a one-hop glitch and low-clarity frames', () => {
    expect(feed([p(57), p(69), p(57), p(57), p(64, 0.5), p(57)])).toEqual([57])
  })

  it('reports the same note again after silence or a new pluck', () => {
    expect(feed([p(57), p(57), null, p(57), p(57)])).toEqual([57, 57])
    expect(feed([p(57), p(57), p(57), p(57), p(57)], [3])).toEqual([57, 57])
  })

  it('reports each new note of a phrase', () => {
    expect(feed([p(57), p(57), p(60), p(60), p(64), p(64)])).toEqual([57, 60, 64])
  })
})

describe('input level', () => {
  it('measures rms and peak and flags clipping', () => {
    expect(level(Float32Array.from([0.5, -0.5, 0.5, -0.5]))).toEqual({ rms: 0.5, peak: 0.5, clip: false })
    expect(level(Float32Array.from([0, 1, 0, 0])).clip).toBe(true)
  })
})
