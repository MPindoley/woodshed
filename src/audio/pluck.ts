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

/** Makes the strings of these notes ready, so their first pluck costs nothing while music plays. */
export const warm = (midis: Iterable<number>) => {
  for (const m of new Set(midis)) voice(audio().ctx, m)
}

export interface Bend {
  semis: number
  release?: boolean
  /** Seconds from the pick to the push (just after it by default) and to letting go (late in the note). */
  up?: number
  down?: number
  /** Semitones from the note where it starts, for a slide into it. */
  from?: number
  /** The string is shaken once the note has settled. */
  vibrato?: boolean
}

/** Vibrato at 5 a second from `from` on, `depth` up and down on the source's rate: 0.0175 of it is 30 cents. */
function shake(c: AudioContext, src: AudioBufferSourceNode, depth: number, from: number) {
  const wave = c.createOscillator()
  wave.frequency.value = 5
  const width = c.createGain()
  width.gain.setValueAtTime(0, from)
  width.gain.linearRampToValueAtTime(depth, from + 0.15)
  wave.connect(width).connect(src.playbackRate)
  wave.start(from)
  src.onended = () => wave.stop()
}

/**
 * Pluck one note at `when` on the AudioContext clock (now by default); with `dur`, it is damped after `dur` s.
 * `bend` pushes the string up that many semitones just after the pick (and lets it back down by the end with
 * `release`); it also carries a slide into the note and its vibrato. `to`: a bus of its own, to be cut short with it. `soft`: sounded by the fretting hand (a hammer-on), so
 * without the pick's attack.
 */
export function pluck(midi: number, when = 0, dur?: number, bend?: Bend, to?: AudioNode, soft = false) {
  const { ctx: c, out: o } = audio()
  const { buffer, freq } = voice(c, midi)
  const src = c.createBufferSource()
  src.buffer = buffer
  const rate = midiToFreq(midi) / freq
  src.playbackRate.value = rate
  const gain = c.createGain()
  gain.gain.value = 0.35
  src.connect(gain).connect(to ?? o)
  const at = Math.max(when, c.currentTime)
  if (soft) {
    gain.gain.setValueAtTime(0, at)
    gain.gain.linearRampToValueAtTime(0.28, at + 0.012)
  }
  // The string's brightest moment is its first; a soft note starts past it.
  src.start(at, soft ? 0.05 : 0)
  if (bend) {
    const span = dur ?? 1
    const up = rate * 2 ** (bend.semis / 12)
    const push = at + Math.max(bend.up ?? 0.04, bend.from ? 0.09 : 0)
    if (bend.from) {
      src.playbackRate.setValueAtTime(rate * 2 ** (bend.from / 12), at)
      src.playbackRate.linearRampToValueAtTime(rate, at + Math.min(0.09, span / 3))
    }
    if (bend.semis) {
      src.playbackRate.setValueAtTime(rate, push)
      src.playbackRate.linearRampToValueAtTime(up, push + Math.min(0.15, span / 3))
    }
    if (bend.vibrato) shake(c, src, up * 0.0175, bend.semis ? push + 0.15 : at + 0.12)
    if (bend.release) {
      const down = at + (bend.down ?? span * 0.6)
      src.playbackRate.setValueAtTime(up, down)
      src.playbackRate.linearRampToValueAtTime(rate, down + Math.min(0.12, span / 4))
    }
  }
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

/** Play a longer run of notes, `gap` seconds apart. Returns a function that silences what is left of it. */
export function playRun(midis: number[], gap: number): () => void {
  const { ctx: c, out: o } = audio()
  const bus = c.createGain()
  bus.connect(o)
  const t0 = c.currentTime + 0.02
  midis.forEach((m, i) => pluck(m, t0 + i * gap, undefined, undefined, bus))
  return () => {
    bus.gain.setTargetAtTime(0, c.currentTime, 0.02)
    setTimeout(() => bus.disconnect(), 300) // cleanup after the fade, not sound timing
  }
}

let noise: AudioBuffer | undefined

/** A muted scratch at `when`: a short band-passed noise burst, the pick across dead strings. `to` as in `pluck`. */
export function scratch(when = 0, gain = 0.3, to?: AudioNode) {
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
  src
    .connect(band)
    .connect(env)
    .connect(to ?? o)
  src.start(at)
}
