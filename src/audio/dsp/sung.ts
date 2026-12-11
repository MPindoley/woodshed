import type { Pitch } from './pitch'

export interface SungFrame {
  t: number
  pitch: Pitch | null
  rms: number
}

export interface SungState {
  midi: number
  /** Cents from `midi`, from the median of the last few hops, so the needle settles through vibrato. */
  cents: number
  /** When the note started, on the audio clock. */
  t: number
  /** True on the first frame the note counts. */
  new: boolean
}

const med = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/**
 * Sung notes from per-hop pitches. A note counts once it holds `minSec` within `band` semitones of its recent median
 * (vibrato stays one note); a new pitch must last `switchHops` hops to start a new note (glitches and scoops don't);
 * a gap longer than `gapSec` ends the note. Frames under the `gate` level are silence. Returns the held note on every
 * voiced frame once it counts, with `new` set on the first.
 */
export function voiceTracker({
  minSec = 0.12,
  band = 0.6,
  clarity = 0.85,
  gapSec = 0.05,
  switchHops = 4,
  recent = 18,
} = {}) {
  let run: number[] = []
  let start = 0
  let lastVoiced = -Infinity
  let pending: { p: number; t: number }[] = []
  let reported: number | null = null
  return (f: SungFrame, gate = 0): SungState | null => {
    if (!f.pitch || f.pitch.clarity < clarity || f.rms < gate) {
      if (f.t - lastVoiced > gapSec) [run, pending, reported] = [[], [], null]
      return null
    }
    lastVoiced = f.t
    const p = f.pitch.midi + f.pitch.cents / 100
    if (run.length && Math.abs(p - med(run.slice(-recent))) > band) {
      pending.push({ p, t: f.t })
      if (pending.length < switchHops) return null
      const pm = med(pending.map((x) => x.p))
      if (!pending.every((x) => Math.abs(x.p - pm) <= band)) {
        pending.shift()
        return null
      }
      ;[run, start, pending, reported] = [pending.map((x) => x.p), pending[0]!.t, [], null]
    } else {
      pending = []
      if (!run.length) start = f.t
      run.push(p)
    }
    if (f.t - start < minSec) return null
    const m = med(run.slice(-recent))
    const midi = Math.round(m)
    // A slow slide of more than the band also counts as a new note.
    const isNew = reported === null || Math.abs(m - reported) > band
    if (isNew) reported = midi
    return { midi, cents: (m - midi) * 100, t: start, new: isNew }
  }
}
