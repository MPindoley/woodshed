let ctx: AudioContext | undefined
let out: AudioNode | undefined

/** The shared AudioContext, created on first use (a click), resumed if the browser suspended it. */
export function audio(): { ctx: AudioContext; out: AudioNode } {
  if (!ctx) {
    // The smallest output buffer the device allows; with the input filters off, this took Chrome's round trip
    // from about 67 ms to 19 ms in a 2021 measurement.
    ctx = new AudioContext({ latencyHint: 0 })
    out = ctx.createDynamicsCompressor()
    out.connect(ctx.destination)
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return { ctx, out: out! }
}

export const midiToFreq = (midi: number) => 440 * 2 ** ((midi - 69) / 12)

/**
 * Karplus-Strong string: a noise burst circulating through a decaying two-tap average. Returns the samples
 * and the pitch the loop really rings at (the period is a whole number of samples), so playback can retune.
 */
export function ksBuffer(freq: number, rate: number, random = Math.random) {
  // The two-tap average shortens the loop by half a sample.
  const length = Math.max(2, Math.round(rate / freq + 0.5))
  const actual = rate / (length - 0.5)
  const seconds = 3 * (82 / actual) ** 0.3
  const decay = 0.001 ** (1 / (seconds * actual)) // -60 dB after `seconds`
  const loop = Float32Array.from({ length }, () => random() * 2 - 1)
  const data = new Float32Array(Math.floor(rate * seconds))
  for (let i = 0; i < data.length; i++) {
    const j = i % length
    data[i] = loop[j]!
    loop[j] = decay * 0.5 * (loop[j]! + loop[(j + 1) % length]!)
  }
  return { data, freq: actual }
}

const voices = new Map<number, { buffer: AudioBuffer; freq: number }>()

function voice(c: AudioContext, midi: number) {
  let v = voices.get(midi)
  if (!v) {
    const { data, freq } = ksBuffer(midiToFreq(midi), c.sampleRate)
    const buffer = c.createBuffer(1, data.length, c.sampleRate)
    buffer.copyToChannel(data, 0)
    v = { buffer, freq }
    voices.set(midi, v)
  }
  return v
}

/** Pluck one note at `when` on the AudioContext clock (now by default); with `dur`, it is damped after `dur` s. */
export function pluck(midi: number, when = 0, dur?: number) {
  const { ctx: c, out: o } = audio()
  const { buffer, freq } = voice(c, midi)
  const src = c.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = midiToFreq(midi) / freq
  const gain = c.createGain()
  gain.gain.value = 0.35
  src.connect(gain).connect(o)
  const at = Math.max(when, c.currentTime)
  src.start(at)
  if (dur !== undefined) {
    gain.gain.setTargetAtTime(0, at + dur, 0.02)
    src.stop(at + dur + 0.2)
  }
}

/** Play notes one after another, `gap` seconds apart (0.03 = a strum). Returns each start time. */
export function playNotes(midis: number[], gap = 0.03): number[] {
  const t0 = audio().ctx.currentTime + 0.02
  return midis.map((m, i) => {
    pluck(m, t0 + i * gap)
    return t0 + i * gap
  })
}

let noise: AudioBuffer | undefined

/** A muted scratch at `when`: a short band-passed noise burst, the pick across dead strings. */
export function scratch(when = 0, gain = 0.3) {
  const { ctx: c, out: o } = audio()
  if (!noise) {
    noise = c.createBuffer(1, Math.round(c.sampleRate * 0.06), c.sampleRate)
    noise.copyToChannel(
      Float32Array.from({ length: noise.length }, () => Math.random() * 2 - 1),
      0,
    )
  }
  const src = c.createBufferSource()
  src.buffer = noise
  const band = c.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 1800
  const env = c.createGain()
  const at = Math.max(when, c.currentTime)
  env.gain.setValueAtTime(gain, at)
  env.gain.exponentialRampToValueAtTime(0.001, at + 0.05)
  src.connect(band).connect(env).connect(o)
  src.start(at)
}
