// Licks: original phrases written as tab in a home key and position, kept as degrees so they move anywhere.
// Phase 7 shared types (CLAUDE.md 2026-12-22). The parser, re-fingering and catalog build on these.
import type { ScaleId } from './scales'
import type { Degree } from './types'

export type LickStyle = 'blues' | 'mayer' | 'funk' | 'country' | 'neo-soul'

/** What a note does, from the tab's marks: `b` bend, `r` release, `h` `p` legato, `/` `\` slides, `~` vibrato, `x` muted. */
export type NoteTech = 'bend' | 'release' | 'hammer' | 'pull' | 'slide-up' | 'slide-down' | 'vibrato' | 'mute'

/** A lick's techniques as tags; each maps to a Technique Lab drill. */
export type LickTechnique =
  'bend' | 'vibrato' | 'legato' | 'slide' | 'double-stop' | 'rake' | 'hybrid' | 'mute'

/** One played note of a lick, in its home key and position. */
export interface LickNote {
  /** 1 = high E … 6 = low E. */
  string: number
  fret: number
  midi: number
  /** Spelled note and its degree from the lick's tonic. */
  note: string
  degree: Degree
  /** Start, in grid steps from the lick's first column. */
  at: number
  /** Length in grid steps. */
  dur: number
  /** The marks on this note, in order (`7b9~` = bend then vibrato). */
  tech: NoteTech[]
  /** A bend's target in semitones above the fretted pitch (`7b9` = 2). */
  bend?: number
}

export interface Lick {
  /** Stable id, kebab-case: saved attempts (`lick-<id>-<step>`) and review cards (`lick:<id>`) use it. */
  id: string
  title: string
  style: LickStyle
  /** The tonic the tab is written in (its home key), e.g. 'A'. */
  tonic: string
  scale: ScaleId
  /** Plain-text tab: six lines, high E first, one column per grid step. */
  tab: string
  /** Grid steps per beat: 4 = 16ths (default), 3 = triplets (12/8 and shuffle feels). */
  perBeat?: 3 | 4
  techniques: readonly LickTechnique[]
  /** The chord it fits, in Nashville numbers relative to the tonic (`17` = the 1 dominant 7, `1-7`, `4`). */
  fits: string
  difficulty: 1 | 2 | 3
  /** The curriculum stage that draws it first (2–7). */
  stage: 2 | 3 | 4 | 5 | 6 | 7
  /** Matt's own lick (saved in Dexie), not the built-in catalog. */
  own?: boolean
}
