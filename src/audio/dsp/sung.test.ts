import { describe, expect, it } from 'vitest'
import { voiceTracker, type SungFrame } from './sung'

const HOP = 512 / 48000
/** Frames for a pitch curve (fractional MIDI, or null for silence) sampled every hop for `sec` seconds. */
function frames(segments: [number, (s: number) => number | null][], rms = 0.1): SungFrame[] {
  const out: SungFrame[] = []
  let t = 0
  for (const [sec, curve] of segments)
    for (let s = 0; s < sec; s += HOP, t += HOP) {
      const p = curve(s)
      const midi = p === null ? 0 : Math.round(p)
      out.push({
        t,
        rms,
        pitch: p === null ? null : { freq: 0, midi, cents: (p - midi) * 100, clarity: 0.95 },
      })
    }
  return out
}
const run = (fs: SungFrame[], gate = 0) => {
  const track = voiceTracker()
  return fs.map((f) => ({ f, s: track(f, gate) })).filter((x) => x.s?.new)
}
const notes = (fs: SungFrame[], gate = 0) => run(fs, gate).map((x) => x.s!.midi)
const at = (sec: number, c: (s: number) => number | null): [number, (s: number) => number | null] => [sec, c]

describe('voice tracker', () => {
  it('reports a held note once, at its start, within 150 ms', () => {
    const r = run(frames([at(0.4, () => 57)]))
    expect(r.map((x) => x.s!.midi)).toEqual([57])
    expect(r[0]!.s!.t).toBe(0)
    expect(r[0]!.f.t).toBeLessThanOrEqual(0.15)
  })

  it('keeps vibrato as one note, with cents from the recent median', () => {
    const fs = frames([at(0.8, (s) => 57.1 + 0.3 * Math.sin(2 * Math.PI * 5.5 * s))])
    expect(notes(fs)).toEqual([57])
    const track = voiceTracker()
    const last = fs.map((f) => track(f)).at(-1)!
    expect(Math.abs(last.cents - 10)).toBeLessThan(8)
  })

  it('does not count a scoop into the note', () => {
    expect(notes(frames([at(0.08, (s) => 55 + 2 * (s / 0.08)), at(0.4, () => 57)]))).toEqual([57])
  })

  it('ignores a short octave glitch and a short dropout', () => {
    expect(notes(frames([at(0.2, () => 57), at(0.02, () => 69), at(0.2, () => 57)]))).toEqual([57])
    expect(notes(frames([at(0.2, () => 57), at(0.025, () => null), at(0.2, () => 57)]))).toEqual([57])
  })

  it('splits a repeated note at a gap, and follows a legato line', () => {
    expect(notes(frames([at(0.2, () => 57), at(0.08, () => null), at(0.2, () => 57)]))).toEqual([57, 57])
    expect(
      notes(frames([at(0.25, () => 55), at(0.25, () => 57), at(0.25, () => 59), at(0.25, () => 62)])),
    ).toEqual([55, 57, 59, 62])
  })

  it('drops notes shorter than 120 ms and frames under the level gate', () => {
    expect(notes(frames([at(0.08, () => 57), at(0.1, () => null)]))).toEqual([])
    expect(notes(frames([at(0.4, () => 57)], 0.01), 0.05)).toEqual([])
  })
})
