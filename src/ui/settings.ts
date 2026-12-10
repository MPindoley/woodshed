import { useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { TUNINGS, type NeckOptions } from '../theory/fretboard'

export type LabelMode = 'notes' | 'degrees' | 'intervals' | 'fingers' | 'none'
export type HintLevel = 'full' | 'dots' | 'ghost' | 'hidden'
export type TuningId = keyof typeof TUNINGS

export interface Settings {
  labels: LabelMode
  hint: HintLevel
  tuning: TuningId
  capo: number
  frets: 22 | 24
  leftHanded: boolean
  wood: 'rosewood' | 'maple'
}

/** Fretboard settings shared by every module, kept in localStorage. */
export const useSettings = create<Settings & { set: (patch: Partial<Settings>) => void }>()(
  persist(
    (set) => ({
      labels: 'degrees',
      hint: 'full',
      tuning: 'standard',
      capo: 0,
      frets: 22,
      leftHanded: false,
      wood: 'rosewood',
      set: (patch) => set(patch),
    }),
    { name: 'woodshed-settings', version: 1 },
  ),
)

/** Theory-engine neck options from the settings. */
export function useNeck(): Required<NeckOptions> {
  const tuning = useSettings((s) => s.tuning)
  const frets = useSettings((s) => s.frets)
  const capo = useSettings((s) => s.capo)
  return useMemo(() => ({ tuning: TUNINGS[tuning], frets, capo }), [tuning, frets, capo])
}

/** CAGED shapes and boxes assume the standard intervals between strings. */
export const standardIntervals = (t: TuningId) => t === 'standard' || t === 'half-step-down'
