import { Note } from 'tonal'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Mix } from '../../audio/player'
import { STYLES, type StyleId } from '../../audio/styles'
import { MAJOR_KEYS, relativeMinor } from '../../theory/scales'
import { realize, type NumberChord, type RealizedChord } from '../../theory/numbers'
import type { Key } from '../../theory/types'

interface HarmonySettings {
  /** 'G' for G major, 'Em' for E minor. */
  key: string
  /** How a minor key is numbered: from its relative major (6- is home) or from its own tonic (1- is home). */
  numbering: 'relative' | 'tonic'
  labels: 'nashville' | 'roman'
  text: string
  style: StyleId
  bpm: number
  mute: Record<Mix, boolean>
  sevenths: boolean
}

/** Harmony Lab settings, kept in localStorage. */
export const useHarmony = create<HarmonySettings & { set: (patch: Partial<HarmonySettings>) => void }>()(
  persist(
    (set) => ({
      key: 'G',
      numbering: 'relative',
      labels: 'nashville',
      text: '1 5 6- 4',
      style: 'pop',
      bpm: STYLES.pop.bpm,
      mute: { drums: false, bass: false, keys: false },
      sevenths: false,
      set: (patch) => set(patch),
    }),
    { name: 'woodshed-harmony', version: 1 },
  ),
)

export const KEY_OPTIONS = [
  ...MAJOR_KEYS.map((k) => [k, `${k} major`] as const),
  ...MAJOR_KEYS.map((k) => [`${relativeMinor(k)}m`, `${relativeMinor(k)} minor`] as const),
]

export const asKey = (id: string): Key =>
  id.endsWith('m') ? { tonic: id.slice(0, -1), mode: 'minor' } : { tonic: id, mode: 'major' }

/** The tonic and mode the typed numbers count from. */
export function numberedFrom(key: Key, numbering: HarmonySettings['numbering']): Key {
  if (key.mode === 'major' || numbering === 'tonic') return key
  return { tonic: Note.transpose(key.tonic, '3m'), mode: 'major' }
}

/** Spell chart bars in a key, keeping split bars together. */
export function realizeBars(bars: NumberChord[][], from: Key): RealizedChord[][] {
  const flat = realize(bars.flat(), from.tonic, from.mode)
  let i = 0
  return bars.map((bar) => bar.map(() => flat[i++]!))
}
