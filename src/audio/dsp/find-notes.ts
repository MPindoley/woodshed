import type { HeardTone } from '../../theory/pulse'

export interface Found {
  /** Seconds from the start of the samples. */
  notes: HeardTone[]
  /** 0 to 1: how much of the sound was one clear note at a time. Under about 0.5 it is a full mix, and a guess. */
  sure: number
}

/** The single notes in a stretch of sound (run in a worker: see `useNotes`). */
export const findNotes = (data: Float32Array, rate: number): Found => (
  void [data, rate],
  { notes: [], sure: 0 }
)
