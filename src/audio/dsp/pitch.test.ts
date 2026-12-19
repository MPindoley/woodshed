import { describe, expect, it } from 'vitest'
import { ksBuffer } from '../pluck'
import { pitchDetector, toPitch, windowSize } from './pitch'

const rate = 48000
const size = windowSize(rate)
const cents = (a: number, b: number) => 1200 * Math.log2(a / b)
const sine = (freq: number, n = size) =>
  Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin((2 * Math.PI * freq * i) / rate))
/** A seeded stand-in for Math.random: the same plucks every run, so the test can't flake. */
const seeded = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

describe('pitch detection (McLeod)', () => {
  const detect = pitchDetector(size)

  it.each([82.41, 110, 146.83, 196, 246.94, 329.63, 440, 659.26, 1174.66])(
    'a %f Hz sine within 1 cent',
    (f) => {
      const p = detect(sine(f), rate)
      expect(p).not.toBeNull()
      expect(Math.abs(cents(p!.freq, f))).toBeLessThan(1)
      expect(p!.clarity).toBeGreaterThan(0.95)
    },
  )

  // Open low E (MIDI 40) to the 22nd fret on high E (MIDI 86), plucked: the SPEC's Phase 2 range.
  it('names every plucked note from E2 to D6 and lands within 3 cents of it', () => {
    for (let midi = 40; midi <= 86; midi++) {
      const target = 440 * 2 ** ((midi - 69) / 12)
      const { data, freq } = ksBuffer(target, rate, seeded(midi))
      const start = Math.round(0.08 * rate) // past the noisy attack
      const p = detect(data.subarray(start, start + size), rate)
      expect(p, `MIDI ${midi}`).not.toBeNull()
      expect(Math.abs(cents(p!.freq, freq)), `MIDI ${midi}`).toBeLessThan(3)
      // The buffer rings at `freq`, up to 60 cents off the target until playback retunes it.
      expect(p!.midi, `MIDI ${midi}`).toBe(toPitch(freq, 1).midi)
    }
  })

  it('returns nothing for silence or pitches outside the guitar range', () => {
    expect(detect(new Float32Array(size), rate)).toBeNull()
    expect(detect(sine(40), rate)).toBeNull()
    expect(detect(sine(3000), rate)).toBeNull()
  })

  it('gives white noise a low clarity', () => {
    let seed = 1
    const noise = Float32Array.from(
      { length: size },
      () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1,
    )
    const p = detect(noise, rate)
    expect(p === null || p.clarity < 0.6).toBe(true)
  })

  it('splits a frequency into MIDI note and cents', () => {
    expect(toPitch(440, 1)).toMatchObject({ midi: 69, cents: 0 })
    expect(toPitch(440 * 2 ** (30 / 1200), 1).cents).toBeCloseTo(30, 6)
    expect(toPitch(440 * 2 ** (-70 / 1200), 1)).toMatchObject({ midi: 68 })
  })

  it('uses a window long enough for low E at any sample rate', () => {
    expect(windowSize(44100)).toBe(2048)
    expect(windowSize(48000)).toBe(2048)
    expect(windowSize(96000)).toBe(4096)
  })
})
