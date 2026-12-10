import { describe, expect, it } from 'vitest'
import { ksBuffer, midiToFreq } from './pluck'

const rms = (d: Float32Array, from: number, to: number) =>
  Math.sqrt(d.slice(from, to).reduce((s, x) => s + x * x, 0) / (to - from))

/** Average period in samples, from the autocorrelation peak ten cycles out (0.1-sample resolution). */
function period(d: Float32Array, guess: number) {
  let best = 0
  let bestLag = 0
  for (let lag = Math.floor(10 * guess) - 15; lag <= Math.ceil(10 * guess) + 15; lag++) {
    let sum = 0
    for (let i = 0; i < 4096; i++) sum += d[i]! * d[i + lag]!
    if (sum > best) [best, bestLag] = [sum, lag]
  }
  return bestLag / 10
}

describe('Karplus-Strong pluck', () => {
  const rate = 48000

  it.each([40, 64, 88])(
    'MIDI %i rings at the frequency it reports, within 2 cents after playback-rate tuning',
    (m) => {
      const target = midiToFreq(m)
      const { data, freq } = ksBuffer(target, rate)
      const measured = rate / period(data, rate / freq)
      expect(Math.abs(1200 * Math.log2(measured / freq))).toBeLessThan(2)
      // The source plays at target / freq, so any remaining error comes from the period measurement.
      expect(Math.abs(1200 * Math.log2(freq / target))).toBeLessThan(60)
    },
  )

  it('decays to near silence by the end', () => {
    const { data } = ksBuffer(midiToFreq(52), rate)
    const tail = rms(data, data.length - 2400, data.length)
    expect(tail).toBeLessThan(rms(data, 0, 2400) / 100)
  })

  it('maps A4 to 440 Hz', () => {
    expect(midiToFreq(69)).toBe(440)
  })
})
