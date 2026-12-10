import { Interval, Note } from 'tonal'
import { MAJOR_KEYS, relativeMinor } from './scales'
import type { Key } from './types'

const MINOR_KEYS = MAJOR_KEYS.map(relativeMinor)
const OPEN = { major: ['C', 'A', 'G', 'E', 'D'], minor: ['A', 'E', 'D'] }

/** The key whose chord shapes you play with a capo on `capo`: Bb with capo 3 is played as G. */
export function shapeKey(tonic: string, capo: number, mode: Key['mode'] = 'major'): string {
  const chroma = Note.chroma(Note.transpose(tonic, Interval.fromSemitones(-capo)))
  return (mode === 'major' ? MAJOR_KEYS : MINOR_KEYS).find((k) => Note.chroma(k) === chroma)!
}

/** Capos 0–7 that turn the key into open-shape chords (C A G E D, or Am Em Dm). */
export function capoOptions(tonic: string, mode: Key['mode'] = 'major') {
  return Array.from({ length: 8 }, (_, capo) => ({ capo, shapes: shapeKey(tonic, capo, mode) })).filter((o) =>
    OPEN[mode].includes(o.shapes),
  )
}
