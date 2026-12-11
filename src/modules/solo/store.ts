import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_OPTIONS, type CardId, type CardOptions } from '../../practice/cards'
import type { Reference } from './lane'

interface SoloSettings {
  card: CardId
  options: CardOptions
  /** 0 = whole neck, 1–5 = the key's pentatonic boxes. */
  position: number
  reference: Reference
}

/** Soloing Gym settings, kept in localStorage. The band (key, chart, style, tempo) is the Harmony Lab's. */
export const useSolo = create<SoloSettings & { set: (patch: Partial<SoloSettings>) => void }>()(
  persist(
    (set) => ({
      card: 'thirds',
      options: DEFAULT_OPTIONS,
      position: 1,
      reference: 'chord',
      set: (patch) => set(patch),
    }),
    { name: 'woodshed-solo', version: 1 },
  ),
)
