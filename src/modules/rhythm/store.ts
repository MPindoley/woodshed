import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MetronomeConfig } from '../../audio/metronome'

interface RhythmSettings {
  bpm: number
  beats: number
  subdivision: MetronomeConfig['subdivision']
  accent: boolean
  backbeat: boolean
  useGap: boolean
  gap: { on: number; off: number }
  useRamp: boolean
  ramp: { step: number; every: number; to: number }
  volume: number
  motionBpm: number
  motionBackbeat: boolean
  /** Constant motion, one per 16th: true = strum the chord, false = muted scratch. */
  pattern: boolean[]
}

/** Metronome and constant-motion settings, kept in localStorage. */
export const useRhythm = create<RhythmSettings & { set: (patch: Partial<RhythmSettings>) => void }>()(
  persist(
    (set) => ({
      bpm: 80,
      beats: 4,
      subdivision: 1,
      accent: true,
      backbeat: false,
      useGap: false,
      gap: { on: 2, off: 2 },
      useRamp: false,
      ramp: { step: 2, every: 4, to: 120 },
      volume: 0.6,
      motionBpm: 70,
      motionBackbeat: true,
      // Strum every 16th with a muted scratch on 2 and 4.
      pattern: Array.from({ length: 16 }, (_, i) => i !== 4 && i !== 12),
      set: (patch) => set(patch),
    }),
    { name: 'woodshed-rhythm', version: 1 },
  ),
)

export const clampBpm = (bpm: number) => Math.max(30, Math.min(300, Math.round(bpm)))
