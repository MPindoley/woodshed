import { describe, expect, it } from 'vitest'
import { ksBuffer } from '../pluck'
import { onsetDetector } from './onset'

const rate = 48000
const BLOCK = 128

/** Mix plucks of `midi` starting at `times` (seconds) into one signal, over a little background hiss. */
function plucks(times: number[], midi = 52, seconds = 2) {
  const out = new Float32Array(rate * seconds)
  let seed = 7
  for (let i = 0; i < out.length; i++)
    out[i] = (((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1) * 0.001
  const { data } = ksBuffer(440 * 2 ** ((midi - 69) / 12), rate)
  for (const t of times) {
    const at = Math.round(t * rate)
    for (let i = 0; i < data.length && at + i < out.length; i++) out[at + i]! += 0.5 * data[i]!
  }
  return out
}

function run(signal: Float32Array) {
  const detect = onsetDetector(rate)
  const found: number[] = []
  for (let i = 0; i + BLOCK <= signal.length; i += BLOCK) {
    const t = detect(signal.subarray(i, i + BLOCK), i / rate)
    if (t !== null) found.push(t)
  }
  return found
}

describe('onset detection', () => {
  it('finds each pluck within 5 ms, once', () => {
    const times = [0.1, 0.35, 0.6, 0.85, 1.1]
    const found = run(plucks(times))
    expect(found).toHaveLength(times.length)
    found.forEach((t, i) => expect(Math.abs(t - times[i]!)).toBeLessThan(0.005))
  })

  it('finds fast 16th notes at 100 bpm (150 ms apart) on a ringing string', () => {
    const times = Array.from({ length: 8 }, (_, i) => 0.2 + i * 0.15)
    const found = run(plucks(times, 45))
    expect(found).toHaveLength(times.length)
    found.forEach((t, i) => expect(Math.abs(t - times[i]!)).toBeLessThan(0.005))
  })

  it('stays quiet through a long decaying note and through hiss', () => {
    expect(run(plucks([0.1], 40, 2))).toHaveLength(1)
    expect(run(plucks([], 40, 1))).toHaveLength(0)
  })
})
