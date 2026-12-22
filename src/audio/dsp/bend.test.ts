import { describe, expect, it } from 'vitest'
import { bendResult } from './bend'
import { synth } from './track.fixture'

/** Cents above the fretted note: straight for `wait` s, up `to` cents over `rise` s, held, then back down. */
const shape =
  ({ to = 200, wait = 0.15, rise = 0.3, hold = 0.8, fall = 0.2 }) =>
  (t: number) => {
    const up = Math.min(1, Math.max(0, (t - wait) / rise))
    const down = Math.min(1, Math.max(0, (t - wait - rise - hold) / fall))
    return to * (up - down)
  }

describe('bend result', () => {
  it('measures a whole-step bend held in tune', () => {
    const r = bendResult(synth(1.5, 55, shape({ fall: 0.01 })), 2)
    expect(Math.abs(r.reached - 200)).toBeLessThanOrEqual(8)
    expect(Math.abs(r.heldMs - 800)).toBeLessThanOrEqual(40)
    expect(r.pass).toBe(true)
  })

  it('passes a half step and a step and a half', () => {
    expect(bendResult(synth(1.5, 60, shape({ to: 100 })), 1).pass).toBe(true)
    expect(bendResult(synth(1.5, 50, shape({ to: 300, rise: 0.45 })), 3).pass).toBe(true)
  })

  it('does not pass a bend that falls short or holds under 300 ms', () => {
    const short = bendResult(synth(1.5, 55, shape({ to: 170 })), 2)
    expect(Math.abs(short.reached - 170)).toBeLessThanOrEqual(8)
    expect(short.heldMs).toBe(0)
    expect(short.pass).toBe(false)
    const brief = bendResult(synth(1, 55, shape({ hold: 0.2 })), 2)
    expect(Math.abs(brief.heldMs - 200)).toBeLessThanOrEqual(40)
    expect(brief.pass).toBe(false)
  })

  it('measures a release from the note it lands on, and a pre-bend the same way', () => {
    const release = bendResult(synth(1.6, 55, shape({ hold: 0.4 })), 2)
    expect(Math.abs(release.reached - 200)).toBeLessThanOrEqual(8)
    expect(release.pass).toBe(true)
    expect(Math.abs(release.now)).toBeLessThanOrEqual(8) // back on the fretted note
    // Picked already bent up a step, held, released.
    const pre = bendResult(
      synth(1.2, 55, (t) => (t < 0.5 ? 200 : 200 * Math.max(0, 1 - (t - 0.5) / 0.25))),
      2,
    )
    expect(Math.abs(pre.reached - 200)).toBeLessThanOrEqual(8)
    expect(Math.abs(pre.heldMs - 500)).toBeLessThanOrEqual(40)
    expect(pre.pass).toBe(true)
  })

  it('holds through octave glitches, and says where the bend is now', () => {
    const track = synth(1.5, 55, shape({ fall: 0.01 })).map((p, i) =>
      i === 60 || i === 61 || i === 90 ? { ...p, pitch: p.pitch + 12 } : p,
    )
    expect(bendResult(track, 2).heldMs).toBeGreaterThan(700)
    const rising = bendResult(synth(0.3, 55, shape({})), 2)
    expect(Math.abs(rising.now - 90)).toBeLessThanOrEqual(15) // near halfway up, a hop behind
  })

  it('is empty for nothing heard', () => {
    expect(bendResult([], 2)).toEqual({ reached: 0, heldMs: 0, now: 0, pass: false })
  })
})
