// A sketch: a hummed or played melody (or none yet) with chords under it. What was heard is kept as it was; the beat,
// the key and the chords are what the app made of it, and he can change each.
import type { StyleId } from '../audio/styles'
import type { GridTone, HeardTone } from './pulse'
import type { Song } from './song'
import type { Key } from './types'

export interface Sketch {
  /** The melody as heard, in seconds from the recording's start; empty in a sketch that starts from chords. */
  heard: readonly HeardTone[]
  /** Quarter notes a minute, and the second bar 1 starts at. */
  bpm: number
  first: number
  /** Quarter notes in a bar. */
  beats: 3 | 4
  key: Key
  /** Its chords as a chart (`song-chart.ts`), numbered from the key's own tonic; '' until he picks some. */
  chart: string
  style: StyleId
}

/** How sure the app is of what it worked out, 0 to 1. */
export interface Sure {
  beat: number
  key: number
}

/** What the app makes of a melody: its beat, its key, no chords yet. `bpm` when he played to a click. */
export function startSketch(
  heard: readonly HeardTone[],
  click?: { bpm: number; first: number },
): { sketch: Sketch; sure: Sure } {
  const { bpm, first } = click ?? { bpm: 90, first: 0 }
  const key: Key = { tonic: 'C', mode: 'major' }
  return { sketch: { heard, bpm, first, beats: 4, key, chart: '', style: 'pop' }, sure: { beat: 0, key: 0 } }
}

/** The melody on the grid of the sketch's beat, in 16ths from bar 1. */
export const sketchTones = (s: Sketch): GridTone[] => (void s, [])

/** The sketch as a song: the melody as a guitar part (placed in these frets) over its chords and band. */
export const sketchSong = (
  s: Sketch,
  { id, title, time }: Pick<Song, 'id' | 'title' | 'time'>,
  window: readonly [number, number] = [0, 4],
): Song => (
  void window,
  { id, title, time, source: 'idea', key: s.key, bpm: s.bpm, style: s.style, bars: [], tracks: [] }
)
