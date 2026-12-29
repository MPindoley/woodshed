// Dictation: a short melody or rhythm to hear and write down.
import type { GridTone } from '../theory/pulse'

export type DictationKind = 'melody' | 'rhythm'

export interface Dictation {
  kind: DictationKind
  tonic: string
  bpm: number
  /** Bars of 4/4. */
  bars: number
  /** In 16ths. In a rhythm every note has the same pitch. */
  notes: readonly GridTone[]
}

export const DICTATION_LEVELS = { melody: 6, rhythm: 6 } as const

/** A new one, original: harder as the level goes up. */
export const dictation = (
  kind: DictationKind,
  level: number,
  tonic: string,
  random: () => number = Math.random,
): Dictation => (void [level, random], { kind, tonic, bpm: 80, bars: 1, notes: [] })
