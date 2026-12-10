import { audio, midiToFreq } from './pluck'

/** A soft root-and-5th drone (two saws through a lowpass). Returns a function that fades it out. */
export function startDrone(midi: number): () => void {
  const { ctx, out } = audio()
  const t = ctx.currentTime
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 700
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, t)
  gain.gain.linearRampToValueAtTime(0.12, t + 0.6)
  filter.connect(gain).connect(out)
  const oscs = [midi, midi + 7, midi + 12].map((m) => {
    const o = ctx.createOscillator()
    o.type = m === midi + 12 ? 'sine' : 'sawtooth'
    o.frequency.value = midiToFreq(m)
    o.connect(filter)
    o.start(t)
    return o
  })
  return () => {
    const now = ctx.currentTime
    gain.gain.cancelScheduledValues(now)
    gain.gain.setValueAtTime(gain.gain.value, now)
    gain.gain.linearRampToValueAtTime(0, now + 0.4)
    oscs.forEach((o) => o.stop(now + 0.45))
  }
}
