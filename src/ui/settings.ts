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
  /** Chosen audio input (device id), or the browser default. */
  inputId: string
  /** Measured round trip from the click to the analyser, in ms; null until calibrated on this device. */
  latencyMs: number | null
  /** Today's session length in minutes. */
  sessionMinutes: 20 | 40 | 60
  /** Hold a screen wake lock while the app is open. */
  keepAwake: boolean
}

/** Settings shared by every module, kept in localStorage (so the input and latency stay per device). */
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
      inputId: '',
      latencyMs: null,
      sessionMinutes: 20,
      keepAwake: true,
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
