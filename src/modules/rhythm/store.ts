import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { MetronomeConfig } from '../../audio/metronome'
import { COMPING, MUTING_DRILLS, strokes, type Stroke } from '../../practice/comping'

interface RhythmSettings {
  bpm: number
  beats: number
  /** 6 and 7 beats grouped as 6/8 (3+3) and 7/8 (2+2+3). */
  grouped: boolean
  subdivision: MetronomeConfig['subdivision']
  /** 50 (straight) to 75. */
  swing: number
  accent: boolean
  backbeat: boolean
  useGap: boolean
  gap: { on: number; off: number }
  useRamp: boolean
  ramp: { step: number; every: number; to: number }
  volume: number
  motionBpm: number
  /** Constant motion and comping click on 2 and 4. */
  motionBackbeat: boolean
  /** Constant motion, one stroke per 16th. */
  pattern: Stroke[]
  /** The comping pattern's id and tempo. */
  comp: string
  compBpm: number
}

/** Metronome, constant-motion and comping settings, kept in localStorage. */
export const useRhythm = create<RhythmSettings & { set: (patch: Partial<RhythmSettings>) => void }>()(
  persist(
    (set) => ({
      bpm: 80,
      beats: 4,
      grouped: false,
      subdivision: 1,
      swing: 50,
      accent: true,
      backbeat: false,
      useGap: false,
      gap: { on: 2, off: 2 },
      useRamp: false,
      ramp: { step: 2, every: 4, to: 120 },
      volume: 0.6,
      motionBpm: 70,
      motionBackbeat: true,
      pattern: strokes(MUTING_DRILLS[0]!.grid),
      comp: COMPING[0]!.id,
      compBpm: COMPING[0]!.bpm,
      set: (patch) => set(patch),
    }),
    {
      name: 'woodshed-rhythm',
      version: 2,
      // Version 1 kept the grid as strum (true) or muted scratch (false).
      migrate: (old, version) => {
        const s = old as Omit<Partial<RhythmSettings>, 'pattern'> & { pattern?: (boolean | Stroke)[] }
        if (version < 2 && s.pattern)
          s.pattern = s.pattern.map((p) => (p === true ? 'strum' : p === false ? 'mute' : p))
        return s as RhythmSettings
      },
    },
  ),
)

export const clampBpm = (bpm: number) => Math.max(30, Math.min(300, Math.round(bpm)))
