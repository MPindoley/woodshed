import type { GridTone } from '../theory/pulse'
import type { Key } from '../theory/types'

/** A recording he owns, opened at the transcription desk. The file itself stays in `trackFiles`. */
export interface Track {
  id: string
  /** Date.now() when he opened it. */
  time: number
  name: string
  /** Seconds. */
  length: number
  /** How he left it. */
  loop?: Loop
  speed: number
  key: Key
  /** His transcriptions, by the stretch they come from. */
  lines: readonly TrackLine[]
}

/** A stretch of the recording that is a whole number of bars, which gives the tempo. */
export interface Loop {
  /** Seconds. */
  from: number
  to: number
  bars: number
  /** Quarter notes in a bar. */
  beats: 3 | 4
}

/** What he wrote down of one loop: notes in 16ths from its start. */
export interface TrackLine {
  loop: Loop
  notes: readonly GridTone[]
  /** The own lick it was saved as. */
  lick?: string
}

/** The file as he opened it, by the track's id. */
export interface TrackFile {
  id: string
  file: Blob
}
