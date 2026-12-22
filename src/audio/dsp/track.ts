import type { Pitch } from './pitch'

/**
 * One clearly pitched analysis hop: audio-clock seconds and the pitch as fractional MIDI (57.25 = A3 25¢ sharp),
 * the same unit as a take's frames. Bends and vibrato are measured from tracks of these.
 */
export interface PitchPoint {
  t: number
  pitch: number
}

/**
 * Splits the mic's hops into picks: an onset starts a new pick, and a pick ends after `endSec` with no clear pitch.
 * Returns the pick so far (the same array, growing) and, on the hop a pick ends, that pick.
 */
export function pickTracker(endSec = 0.25) {
  let track: PitchPoint[] = []
  let last = -Infinity
  return (f: { t: number; pitch: Pitch | null; onset: number | null }) => {
    const pitch = f.pitch && f.pitch.clarity >= 0.9 ? f.pitch.midi + f.pitch.cents / 100 : null
    let ended: PitchPoint[] | null = null
    if (track.length && (f.onset !== null || (pitch === null && f.t - last > endSec)))
      [ended, track] = [track, []]
    if (pitch !== null) {
      track.push({ t: f.t, pitch })
      last = f.t
    }
    return { track, ended }
  }
}
