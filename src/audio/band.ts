import type { BandEvent } from './backing'
import { audio, midiToFreq } from './pluck'

/**
 * A small synthesized band: drums from noise and pitch-dropped sines, a filtered-saw bass, and keys as an
 * electric piano (two decaying sines) or a pad (detuned saws). Every sound starts at an audio-clock time.
 */
let noiseBuffer: AudioBuffer | undefined
function noise(ctx: AudioContext) {
  if (!noiseBuffer) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = noiseBuffer.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer
  return src
}

/** A gain that jumps to `peak` at `when` and decays to silence over `decay` seconds. */
function hit(ctx: AudioContext, when: number, peak: number, decay: number) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(peak, when + 0.002)
  g.gain.exponentialRampToValueAtTime(0.0001, when + decay)
  return g
}

function kick(ctx: AudioContext, dest: AudioNode, when: number, vel: number) {
  const osc = ctx.createOscillator()
  osc.frequency.setValueAtTime(140, when)
  osc.frequency.exponentialRampToValueAtTime(42, when + 0.12)
  osc.connect(hit(ctx, when, 0.9 * vel, 0.35)).connect(dest)
  osc.start(when)
  osc.stop(when + 0.4)
}

function filteredNoise(
  ctx: AudioContext,
  dest: AudioNode,
  when: number,
  peak: number,
  decay: number,
  hz: number,
) {
  const src = noise(ctx)
  const f = ctx.createBiquadFilter()
  f.type = 'highpass'
  f.frequency.value = hz
  src
    .connect(f)
    .connect(hit(ctx, when, peak, decay))
    .connect(dest)
  src.start(when)
  src.stop(when + decay + 0.02)
}

function tone(ctx: AudioContext, dest: AudioNode, when: number, hz: number, peak: number, decay: number) {
  const osc = ctx.createOscillator()
  osc.type = 'triangle'
  osc.frequency.value = hz
  osc.connect(hit(ctx, when, peak, decay)).connect(dest)
  osc.start(when)
  osc.stop(when + decay + 0.02)
}

function bass(ctx: AudioContext, dest: AudioNode, midi: number, when: number, dur: number, vel: number) {
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.Q.value = 3
  f.frequency.setValueAtTime(900, when)
  f.frequency.exponentialRampToValueAtTime(350, when + 0.15)
  const g = ctx.createGain()
  const end = when + Math.max(dur, 0.06)
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(0.5 * vel, when + 0.005)
  g.gain.setValueAtTime(0.5 * vel, end)
  g.gain.linearRampToValueAtTime(0, end + 0.05)
  f.connect(g).connect(dest)
  for (const [type, gain] of [
    ['sawtooth', 0.5],
    ['sine', 0.9],
  ] as const) {
    const osc = ctx.createOscillator()
    osc.type = type
    osc.frequency.value = midiToFreq(midi)
    const level = ctx.createGain()
    level.gain.value = gain
    osc.connect(level).connect(f)
    osc.start(when)
    osc.stop(end + 0.06)
  }
}

function ep(ctx: AudioContext, dest: AudioNode, notes: number[], when: number, dur: number, vel: number) {
  const end = when + Math.max(dur, 0.08)
  for (const midi of notes) {
    // Decays from the strike toward a low sustain over 1.6 s; released at the end of the note.
    const peak = 0.13 * vel
    const decayEnd = Math.min(end, when + 1.6)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, when)
    g.gain.linearRampToValueAtTime(peak, when + 0.004)
    g.gain.exponentialRampToValueAtTime(peak * 0.15 ** ((decayEnd - when) / 1.6), decayEnd)
    g.gain.setTargetAtTime(0, end, 0.04)
    g.connect(dest)
    for (const [ratio, level] of [
      [1, 1],
      [2, 0.25],
    ]) {
      const osc = ctx.createOscillator()
      osc.frequency.value = midiToFreq(midi) * ratio!
      const l = ctx.createGain()
      l.gain.value = level!
      osc.connect(l).connect(g)
      osc.start(when)
      osc.stop(end + 0.3)
    }
  }
}

function pad(ctx: AudioContext, dest: AudioNode, notes: number[], when: number, dur: number, vel: number) {
  const end = when + dur
  const f = ctx.createBiquadFilter()
  f.type = 'lowpass'
  f.frequency.value = 1400
  const g = ctx.createGain()
  g.gain.setValueAtTime(0, when)
  g.gain.linearRampToValueAtTime(0.05 * vel, when + 0.25)
  g.gain.setValueAtTime(0.05 * vel, end)
  g.gain.linearRampToValueAtTime(0, end + 0.35)
  f.connect(g).connect(dest)
  for (const midi of notes)
    for (const cents of [-7, 7]) {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.frequency.value = midiToFreq(midi)
      osc.detune.value = cents
      osc.connect(f)
      osc.start(when)
      osc.stop(end + 0.4)
    }
}

/** Play one arranged event at `when` (seconds on the audio clock); `beat` is the beat length in seconds. */
export function playEvent(e: BandEvent, when: number, beat: number, dest: AudioNode, keys: 'ep' | 'pad') {
  const { ctx } = audio()
  const dur = e.dur * beat
  switch (e.part) {
    case 'kick':
      return kick(ctx, dest, when, e.vel)
    case 'snare':
      filteredNoise(ctx, dest, when, 0.35 * e.vel, 0.18, 1200)
      return tone(ctx, dest, when, 190, 0.25 * e.vel, 0.08)
    case 'rim':
      return tone(ctx, dest, when, 1700, 0.25 * e.vel, 0.03)
    case 'hat':
      return filteredNoise(ctx, dest, when, 0.12 * e.vel, 0.05, 7000)
    case 'open':
      return filteredNoise(ctx, dest, when, 0.1 * e.vel, 0.3, 7000)
    case 'bass':
      return bass(ctx, dest, e.notes![0]!, when, dur, e.vel)
    case 'keys':
      return (keys === 'pad' ? pad : ep)(ctx, dest, e.notes!, when, dur, e.vel)
  }
}

/** The band's own output, so stopping can silence everything already scheduled. */
export function bandBus() {
  const { ctx, out } = audio()
  const g = ctx.createGain()
  g.gain.value = 0.8
  g.connect(out)
  return g
}

/** Fades a bus out and lets it go, with everything already scheduled on it. */
export function cutBus(bus: GainNode) {
  bus.gain.setTargetAtTime(0, audio().ctx.currentTime, 0.02)
  setTimeout(() => bus.disconnect(), 300) // cleanup after the fade, not sound timing
}
