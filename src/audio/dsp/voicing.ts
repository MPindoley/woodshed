import FFT from 'fft.js'

/** 16384 samples (341 ms at 48 kHz) separates neighboring semitones on the low strings. */
export const SPECTRUM_SIZE = 16384

/** A strum at or above this score counts as heard. */
export const STRUM_PASS = 0.75

/**
 * Magnitude per MIDI note (index = MIDI number), from a Hann-windowed spectrum.
 */
export function semitoneSpectrum(size: number, rate: number) {
  const fft = new FFT(size)
  const spectrum = fft.createComplexArray() as number[]
  const input = new Array<number>(size).fill(0)
  const hann = Float32Array.from(
    { length: size },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (size - 1)),
  )
  // Only bins within 30 cents of a semitone count, so a low note's window leakage stays out of its neighbors.
  const midiOf = Int16Array.from({ length: size / 2 }, (_, k) => {
    const exact = 69 + 12 * Math.log2((k * rate) / size / 440)
    return k > 0 && Math.abs(exact - Math.round(exact)) <= 0.3 ? Math.round(exact) : -1
  })
  return (frame: Float32Array): number[] => {
    const mean = frame.reduce((s, x) => s + x, 0) / size
    for (let i = 0; i < size; i++) input[i] = ((frame[i] ?? 0) - mean) * hann[i]!
    fft.realTransform(spectrum, input)
    const out = new Array<number>(128).fill(0)
    for (let k = 1; k < size / 2; k++) {
      const m = midiOf[k]!
      if (m >= 0 && m < 128) out[m]! += Math.hypot(spectrum[2 * k]!, spectrum[2 * k + 1]!)
    }
    return out
  }
}

/**
 * How well a strum matches an expected voicing, 0 to 1. Between the lowest and highest expected notes (plus
 * two semitones either side) only the voicing's own fundamentals should sound; each expected note must also
 * carry its share. A string that barely rings looks the same as a missing one, so a low score means "not
 * sure", never "wrong": polyphonic checks are a soft score. An expected note's own overtones (its octave, 12th and
 * double octave) are not held against it: a shell chord is wide enough to hold its root's.
 */
export function voicingMatch(semis: number[], midis: number[]): number {
  const lo = Math.min(...midis) - 2
  const hi = Math.max(...midis) + 2
  const overtones = new Set(midis.flatMap((m) => [m + 12, m + 19, m + 24]).filter((m) => !midis.includes(m)))
  let total = 0
  for (let m = lo; m <= hi; m++) if (!overtones.has(m)) total += semis[m] ?? 0
  if (total < 1e-6) return 0
  const shares = midis.map((m) => (semis[m] ?? 0) / total)
  const inVoicing = shares.reduce((s, x) => s + x, 0)
  const present = shares.reduce((s, x) => s + Math.min(1, x / 0.12), 0) / midis.length
  return inVoicing * present
}
