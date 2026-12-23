import { audio, ksBuffer, midiToFreq, pluck, scratch } from '../../audio/pluck'
import type { FretNote } from '../../theory/types'

/** A plucked string whose pitch can move (its `detune` in cents), starting at `when`. */
function voice(midi: number, when: number) {
  const { ctx, out } = audio()
  const { data, freq } = ksBuffer(midiToFreq(midi), ctx.sampleRate)
  const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate)
  buffer.copyToChannel(data, 0)
  const src = ctx.createBufferSource()
  src.buffer = buffer
  src.playbackRate.value = midiToFreq(midi) / freq
  const gain = ctx.createGain()
  gain.gain.value = 0.35
  src.connect(gain).connect(out)
  src.start(when)
  return src
}

const now = () => audio().ctx.currentTime + 0.05

/**
 * A bend or slide demo: the target fretted first (so the ear knows where to go), then the note pushed up to it
 * over 300 ms and held. Every demo returns the audio-clock time its last pick or movement ends.
 */
export function playGlide(from: number, semis: number) {
  const t = now()
  pluck(from + semis, t, 0.9)
  const src = voice(from, t + 1.1)
  src.detune.setValueAtTime(0, t + 1.35)
  src.detune.linearRampToValueAtTime(semis * 100, t + 1.65)
  return t + 1.65
}

/** A held note with vibrato at `rate` Hz and `width` cents peak to peak, starting after a quarter second. */
export function playVibrato(midi: number, rate: number, width: number) {
  const { ctx } = audio()
  const t = now()
  const src = voice(midi, t)
  const lfo = ctx.createOscillator()
  lfo.frequency.value = rate
  const depth = ctx.createGain()
  depth.gain.setValueAtTime(0, t)
  depth.gain.linearRampToValueAtTime(width / 2, t + 0.4)
  lfo.connect(depth).connect(src.detune)
  lfo.start(t)
  lfo.stop(t + 2.5)
  return t + 2.5
}

/**
 * Steps `gap` seconds apart: each step's notes together, `muted` short and dead, an empty
 * step a slap or a rake's dead string (a scratch).
 */
export function playSteps(steps: Pick<FretNote, 'midi'>[][], gap: number, muted = false) {
  const t = now()
  steps.forEach((s, i) => {
    if (!s.length) scratch(t + i * gap, 0.45)
    for (const n of s) pluck(n.midi, t + i * gap, muted ? 0.06 : undefined)
  })
  return t + (steps.length - 1) * gap
}
