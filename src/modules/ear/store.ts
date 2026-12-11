import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { DegreeSetId } from '../../theory/ear'
import type { PhraseScale } from '../../theory/phrases'

export type Direction = 'up' | 'down' | 'harmonic' | 'mixed'
export type CallStyle = 'pop' | 'funk' | 'ballad' | 'country'

interface EarSettings {
  /** Harmony Lab key id: 'G' for G major, 'Em' for E minor. */
  key: string
  degrees: DegreeSetId
  intervals: 'basic' | 'all'
  direction: Direction
  /** Sing to fret: first fret of the 5-fret window, counted from the capo. */
  singFrom: number
  snap: boolean
  hideNeck: boolean
  singDrone: boolean
  callLevel: number
  callScale: PhraseScale
  callStyle: CallStyle
  callBpm: number
  repeat: boolean
  progLevel: number
}

/** Ear page settings, kept in localStorage. */
export const useEar = create<EarSettings & { set: (patch: Partial<EarSettings>) => void }>()(
  persist(
    (set) => ({
      key: 'G',
      degrees: 'major',
      intervals: 'basic',
      direction: 'up',
      singFrom: 2,
      snap: false,
      hideNeck: false,
      singDrone: true,
      callLevel: 1,
      callScale: 'minor-pentatonic',
      callStyle: 'pop',
      callBpm: 80,
      repeat: false,
      progLevel: 1,
      set: (patch) => set(patch),
    }),
    { name: 'woodshed-ear', version: 1 },
  ),
)
