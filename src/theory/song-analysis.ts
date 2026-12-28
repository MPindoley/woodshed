// What a song is made of: its key, the chords from outside it, and where each section sits on the neck.
import type { ScaleId } from './scales'
import type { Section, Song } from './song'
import type { Key } from './types'

/** The likeliest keys, best first, each with how sure it is (0–1). */
export const detectKeys = (song: Song): { key: Key; sure: number }[] => [{ key: song.key, sure: 1 }]

export interface ChordNote {
  /** The chord's bar and its place in the bar's `chords`. */
  bar: number
  chord: number
  /** Borrowed from the parallel key, the 5 of another chord, or neither. */
  kind: 'borrowed' | 'secondary' | 'outside'
  /** In a few words: "borrowed from G minor", "the 5 of the 2". */
  words: string
}

/** The chords that aren't the key's own. */
export const outsideChords = (song: Song): ChordNote[] => (void song, [])

export interface SectionScale {
  section: Section
  /** Measured from the song's tonic. */
  tonic: string
  scale: ScaleId
  /** Where it lies: the frets it covers, and the position in words ("box 1"). */
  window: [number, number]
  place: string
  /** Why this one, in a few words. */
  why: string
}

/** A scale and a place on the neck for each section. */
export const sectionScales = (song: Song): SectionScale[] => (void song, [])
