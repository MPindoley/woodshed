import { PitchDetector } from 'pitchy'

export interface Pitch {
  freq: number
  midi: number
  /** Distance from `midi`, in cents (−50 to +50). */
  cents: number
  /** 0 to 1: how periodic the frame is. Below about 0.9 it is not a clear note. */
  clarity: number
}

/** Open low E is 82 Hz and the 24th fret on high E is 1319 Hz; leave a little room for drop tunings and bends. */
export const MIN_FREQ = 70
export const MAX_FREQ = 1400

/** At least 3 periods of low E: 2048 samples up to 48 kHz, 4096 above. */
export const windowSize = (rate: number) => (rate > 48000 ? 4096 : 2048)

export function toPitch(freq: number, clarity: number): Pitch {
  const exact = 69 + 12 * Math.log2(freq / 440)
  const midi = Math.round(exact)
  return { freq, midi, cents: (exact - midi) * 100, clarity }
}

/** A McLeod pitch detector for frames of `size` samples. Returns null for silence or out-of-range pitch. */
export function pitchDetector(size: number) {
  const detector = PitchDetector.forFloat32Array(size)
  detector.minVolumeDecibels = -60
  const centered = new Float32Array(size)
  return (frame: Float32Array, rate: number): Pitch | null => {
    // A DC offset (some interfaces have one) keeps the NSDF from crossing zero, and MPM then finds nothing.
    const mean = frame.reduce((s, x) => s + x, 0) / size
    for (let i = 0; i < size; i++) centered[i] = frame[i]! - mean
    const [freq, clarity] = detector.findPitch(centered, rate)
    if (!(freq >= MIN_FREQ && freq <= MAX_FREQ) || clarity === 0) return null
    return toPitch(freq, clarity)
  }
}
