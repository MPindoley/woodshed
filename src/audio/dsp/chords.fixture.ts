// Strums for tests, without a guitar: strings as their overtones, uneven as a hand plays them.
import type { Tuning } from '../../theory/types'
import { midiAt, TUNINGS } from '../../theory/fretboard'

const PARTIALS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

/** A chart like x32010 as MIDI, low string first. */
export function charted(chart: string, tuning: Tuning = TUNINGS.standard): number[] {
  return [...chart].flatMap((f, i) => (f === 'x' ? [] : [midiAt(tuning, 6 - i, Number(f))]))
}

/** A strum's sound at `rate`: each string 10 ms after the last, its high overtones weaker and dying sooner. */
export function strumSound(
  midis: readonly number[],
  rate: number,
  seconds: number,
  uneven = 0,
): Float32Array {
  const out = new Float32Array(Math.round(seconds * rate))
  midis.forEach((m, k) => {
    const loud = 0.1 * 10 ** ((uneven * Math.sin(5 * k + m)) / 20)
    const from = Math.round(k * 0.01 * rate)
    for (const n of PARTIALS) {
      const turn = (2 * Math.PI * n * 440 * 2 ** ((m - 69) / 12)) / rate
      const amp = (loud * Math.abs(Math.sin(Math.PI * n * 0.17))) / n ** 1.2
      for (let i = from; i < out.length; i++) {
        const t = (i - from) / rate
        out[i]! += amp * Math.exp(-t * (1 + 0.15 * n)) * Math.sin(turn * (i - from) + n)
      }
    }
  })
  return out
}
