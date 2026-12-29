import type { TakeAudio } from '../audio/recorder'
import type { Sketch, Sure } from '../theory/sketch'

/** Something he caught on the Composition Pad. */
export interface Idea {
  id: string
  /** Date.now() when he recorded it. */
  time: number
  title: string
  sketch: Sketch
  /** What the app wasn't sure of, until he has set it himself. */
  sure: Sure
  /** The prompt he answered with it. */
  prompt?: string
}

/** An idea's recording, by the idea's id (none in a sketch that starts from chords). */
export interface IdeaAudio {
  id: string
  audio: TakeAudio
}
