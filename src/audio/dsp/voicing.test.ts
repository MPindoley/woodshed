import { describe, expect, it } from 'vitest'
import { ksBuffer } from '../pluck'
import { semitoneSpectrum, SPECTRUM_SIZE, STRUM_PASS, voicingMatch } from './voicing'

const rate = 48000

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** A strum, each note 30 ms after the last; the window starts 120 ms in. */
function strum(midis: number[], seed: number) {
  const random = seeded(seed)
  const out = new Float32Array(rate)
  midis.forEach((m, k) => {
    const { data } = ksBuffer(440 * 2 ** ((m - 69) / 12), rate, random)
    const at = Math.round(k * 0.03 * rate)
    for (let i = 0; i < data.length && at + i < out.length; i++) out[at + i]! += 0.3 * data[i]!
  })
  const from = Math.round(0.12 * rate)
  return out.subarray(from, from + SPECTRUM_SIZE)
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]!

describe('strum check against an expected voicing', () => {
  const spectrum = semitoneSpectrum(SPECTRUM_SIZE, rate)
  const score = (played: number[], expected: number[]) =>
    Array.from({ length: 12 }, (_, s) => voicingMatch(spectrum(strum(played, s + 1)), expected))

  it.each([
    ['C major on 3-4-5', [48, 52, 55]],
    ['C major 1st inversion on 1-2-3', [64, 67, 72]],
    ['C major 2nd inversion on 4-5-6', [43, 48, 52]],
    ['E minor on 4-5-6', [40, 43, 47]],
  ])('%s: most right strums pass, no wrong one does', (_, expected) => {
    const [a, b, c] = expected as [number, number, number]
    const right = score(expected, expected)
    expect(median(right)).toBeGreaterThan(STRUM_PASS)
    expect(right.filter((x) => x >= STRUM_PASS).length).toBeGreaterThanOrEqual(8) // of 12
    const wrong = [
      [a, b - 1, c], // third lowered (major ↔ minor)
      [a + 2, b + 2, c + 2], // a whole step off
      [b, c, a + 12], // the next inversion up
      [a, b, c + 2], // one string on the wrong fret
    ]
    for (const w of wrong) expect(Math.max(...score(w, expected))).toBeLessThan(STRUM_PASS)
  })

  it.each([
    ['A7 shell on 6-4-3', [45, 55, 61]],
    ['D7 shell on 5-4-3', [50, 54, 60]],
    ['E7 shell on 5-4-3', [52, 56, 62]],
    ['G7 shell on 6-4-3', [43, 53, 59]],
  ])('%s: its root’s own octave is not a wrong note', (_, expected) => {
    const [a, b, c] = expected as [number, number, number]
    expect(score(expected, expected).filter((x) => x >= STRUM_PASS).length).toBeGreaterThanOrEqual(8) // of 12
    const wrong = [
      [a, b - 1, c], // one note a fret flat
      [a, b, c - 1],
      [a + 1, b + 1, c + 1], // a fret up
      [a + 5, b + 5, c + 5], // the 4 chord for the 1
    ]
    for (const w of wrong) expect(Math.max(...score(w, expected))).toBeLessThan(STRUM_PASS)
  })

  it('silence scores zero', () => {
    expect(voicingMatch(spectrum(new Float32Array(SPECTRUM_SIZE)), [48, 52, 55])).toBe(0)
  })
})
