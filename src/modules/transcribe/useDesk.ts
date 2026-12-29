import type { DeskAudio } from '../../audio/desk'
import type { Found } from '../../audio/dsp/find-notes'

export interface DeskPlay {
  audio: DeskAudio | null
  /** Seconds of the recording: a loop, or from here to the end. */
  from: number
  to: number
  loop: boolean
  /** 1 = as recorded, 0.5 = half as fast; the pitch stays. */
  speed: number
}

export interface Desk {
  playing: boolean
  /** Seconds into the recording that sound now, null when stopped. Read it in an animation frame. */
  position: () => number | null
  play: () => void
  stop: () => void
}

/** Plays a stretch of a recording; a change of speed or loop while it plays starts the stretch over. */
export function useDesk(play: DeskPlay): Desk {
  void play
  return { playing: false, position: () => null, play: () => {}, stop: () => {} }
}

/** The notes the app hears in a stretch, worked out in a worker; null until `find` has run for this stretch. */
export function useNotes(audio: DeskAudio | null, from: number, to: number) {
  void [audio, from, to]
  return { found: null as Found | null, busy: false, find: () => {} }
}
