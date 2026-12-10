import type { Pitch } from './pitch'

/**
 * Turns per-hop pitches into note events: a note counts once the same MIDI note holds for `hops` frames with
 * good clarity. The held note is forgotten on silence or a new pluck, so a repeated note counts again.
 */
export function noteTracker({ hops = 2, clarity = 0.9 } = {}) {
  let candidate = -1
  let count = 0
  let held = -1
  return (p: Pitch | null, onset: boolean): Pitch | null => {
    if (onset) held = -1
    if (!p) {
      candidate = -1
      count = 0
      held = -1
      return null
    }
    if (p.clarity < clarity) return null
    count = p.midi === candidate ? count + 1 : 1
    candidate = p.midi
    if (count >= hops && candidate !== held) {
      held = candidate
      return p
    }
    return null
  }
}
