import type { TakeAudio } from '../../audio/recorder'
import type { HeardTone } from '../../theory/pulse'

export interface Captured {
  /** Notes sung or played, in seconds from the audio's first sample; pitches as heard (62.3 is 30 cents sharp). */
  heard: HeardTone[]
  audio: TakeAudio
  /** Set when he recorded to a click. */
  click?: { bpm: number; first: number }
}

export interface Capture {
  recording: boolean
  /** Whole seconds recorded so far, and the notes heard. */
  seconds: number
  notes: number
  /** Records at once (the mic must be on), to a click at `bpm` when given. */
  start: (bpm?: number) => void
  /** Ends it; null when there was nothing to keep. */
  stop: () => Captured | null
}

/** One-tap recording of an idea, by voice or guitar. `onFull` runs at the longest length. */
export function useCapture(onFull: () => void): Capture {
  void onFull
  return { recording: false, seconds: 0, notes: 0, start: () => {}, stop: () => null }
}
