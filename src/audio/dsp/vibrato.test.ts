import { describe, expect, it } from 'vitest'
import { gauss, synth } from './track.fixture'
import { onTarget, vibrato, vibratoTarget } from './vibrato'

/** A slow drift under the vibrato: 30¢ over 2.5 s plus an 8¢ wander. */
const drift = (t: number) => 12 * t + 8 * Math.sin(2 * Math.PI * 0.3 * t)

/** A played vibrato: the rate wanders ±0.2 Hz and the width ±10%, after a straight quarter second. */
function played(rate: number, width: number) {
  return (t: number) => {
    if (t < 0.25) return drift(t)
    const s = t - 0.25
    const phase = 2 * Math.PI * rate * s + 0.4 * (1 - Math.cos(Math.PI * s))
    const w = width * (1 + 0.1 * Math.sin(2 * Math.PI * 0.7 * s))
    return (w / 2) * Math.sin(phase) + drift(t)
  }
}

describe('vibrato', () => {
  it.each([
    [5, 80],
    [7, 30],
  ])('reads a %d Hz, %d¢ vibrato within 0.3 Hz and 10¢, through jitter and drift', (rate, width) => {
    const v = vibrato(synth(2.5, 57, played(rate, width), { jitter: 4 }), 0)
    expect(v).not.toBeNull()
    expect(Math.abs(v!.rate - rate)).toBeLessThanOrEqual(0.3)
    expect(Math.abs(v!.width - width)).toBeLessThanOrEqual(10)
    expect(v!.steady).toBeGreaterThan(0.8)
  })

  it('reads through dropped hops and octave glitches', () => {
    const drop = gauss(3)
    const track = synth(2.5, 57, played(6, 50), { jitter: 4 })
      .filter(() => drop() > -1.6) // about 5% of hops missing
      .map((p, i) => (i === 40 || i === 120 ? { ...p, pitch: p.pitch + 12 } : p))
    const v = vibrato(track, 0)!
    expect(Math.abs(v.rate - 6)).toBeLessThanOrEqual(0.3)
    expect(Math.abs(v.width - 50)).toBeLessThanOrEqual(10)
  })

  it('reads a guitar vibrato that only bends up from the fretted note', () => {
    const v = vibrato(
      synth(2, 62, (t) => 30 * (1 - Math.cos(2 * Math.PI * 5.5 * t))),
      0,
    )!
    expect(Math.abs(v.rate - 5.5)).toBeLessThanOrEqual(0.3)
    expect(Math.abs(v.width - 60)).toBeLessThanOrEqual(10)
  })

  it('undoes the pitch detector smoothing fast vibrato (each hop is the average of its 43 ms window)', () => {
    const W = 2048 / 48000
    const heard = (f: (t: number) => number) => (t: number) =>
      Array.from({ length: 20 }, (_, k) => f(t - (W * (k + 0.5)) / 20)).reduce((a, b) => a + b) / 20
    for (const [rate, width] of [
      [5, 80],
      [7, 30],
    ] as const) {
      const v = vibrato(synth(2.5, 57, heard(played(rate, width)), { jitter: 2 }))!
      expect(Math.abs(v.width - width), `${rate} Hz`).toBeLessThanOrEqual(4)
    }
  })

  it('finds nothing in a straight note, a bend, or under 3 cycles', () => {
    expect(vibrato(synth(2, 57, drift, { jitter: 4 }))).toBeNull()
    expect(vibrato(synth(2, 55, (t) => 200 * Math.min(1, Math.max(0, (t - 0.15) / 0.3))))).toBeNull()
    expect(vibrato(synth(0.4, 57, (t) => 40 * Math.sin(2 * Math.PI * 5 * t)))).toBeNull() // 2 cycles
    expect(vibrato([])).toBeNull()
  })

  it('scores an uneven vibrato as less steady', () => {
    const steady = vibrato(synth(2.5, 57, played(6, 50)))!.steady
    // Each half-cycle a different length (60 to 140 ms) and depth (20 to 80¢).
    const r = gauss(11)
    const halves: { at: number; len: number; depth: number }[] = []
    for (let at = 0; at < 2.5;) {
      const len = 0.1 + 0.04 * Math.max(-1, Math.min(1, r()))
      halves.push({ at, len, depth: 50 + 30 * Math.max(-1, Math.min(1, r())) })
      at += len
    }
    const uneven = (t: number) => {
      const k = halves.findIndex((h) => t < h.at + h.len)
      const h = halves[k]!
      return (k % 2 ? -1 : 1) * (h.depth / 2) * Math.sin((Math.PI * (t - h.at)) / h.len)
    }
    const v = vibrato(synth(2.4, 57, uneven))
    expect(v?.steady ?? 0).toBeLessThan(steady - 0.2)
  })
})

describe('vibrato targets', () => {
  it('wide and slow is 50–100¢ at 4–6 Hz; narrow and fast is 15–40¢ at 6–8 Hz', () => {
    const wide = { rate: 5, width: 80, steady: 0.9 }
    const narrow = { rate: 7, width: 30, steady: 0.9 }
    expect(onTarget(wide, vibratoTarget.wide)).toBe(true)
    expect(onTarget(wide, vibratoTarget.narrow)).toBe(false)
    expect(onTarget(narrow, vibratoTarget.narrow)).toBe(true)
    expect(onTarget(narrow, vibratoTarget.wide)).toBe(false)
    expect(onTarget({ rate: 6, width: 50, steady: 0.5 }, vibratoTarget.wide)).toBe(true) // edges count
    expect(onTarget({ rate: 5, width: 45, steady: 0.9 }, vibratoTarget.wide)).toBe(false)
    expect(onTarget(null, vibratoTarget.wide)).toBe(false)
  })
})
