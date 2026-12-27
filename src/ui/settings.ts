import { createContext, useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { localDate } from '../practice/calendar'
import type { StageId } from '../practice/curriculum'
import type { Lean } from '../practice/routine'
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
  wood: 'engraved' | 'rosewood' | 'maple'
  /** Paper (light), plate (dark), or follow the system. */
  theme: 'system' | 'light' | 'dark'
  /** Chosen audio input (device id), or the browser default. */
  inputId: string
  /** Measured round trip from the click to the analyser, in ms; null until calibrated on this device. */
  latencyMs: number | null
  /** Today's session length in minutes. */
  sessionMinutes: 20 | 40 | 60
  /** The guitar picked at Today's Start (the technique blocks will follow it). */
  guitar: 'electric' | 'acoustic'
  /** Today's free-play day: 0 = Monday … 6 = Sunday, or -1 for none. */
  freeDay: number
  /** Hold a screen wake lock while the app is open. */
  keepAwake: boolean
  /** The curriculum stage Today follows; null until picked (Today then follows stage 2). */
  stage: StageId | null
  /** The local day that stage began (its first capstone waits for it); null when it began before this was kept. */
  stageSince: string | null
  /** The stage the re-entry check placed, as confirmed. */
  placed: StageId | null
  /** The week's focus line from the weekly review; `week` is that week's Monday. The routine leans toward `lean`. */
  focus: { week: string; text: string; lean?: Lean } | null
  /** The capstone weekday: 0 = Monday … 6 = Sunday. */
  capstoneDay: number
  /** The open stage Matt said "Not yet" to: Today doesn't offer it again (a higher one is offered). */
  declined: StageId | null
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
      wood: 'engraved',
      theme: 'system',
      inputId: '',
      latencyMs: null,
      sessionMinutes: 20,
      guitar: 'electric',
      freeDay: 5,
      keepAwake: true,
      stage: null,
      stageSince: null,
      placed: null,
      focus: null,
      capstoneDay: 4,
      declined: null,
      set: (patch) =>
        set((s) =>
          patch.stage && patch.stage !== s.stage ? { ...patch, stageSince: localDate(Date.now()) } : patch,
        ),
    }),
    {
      name: 'woodshed-settings',
      version: 3,
      // v2 (the Engraved look): the old default rosewood neck becomes the engraved one; maple stays a choice.
      // v3 (the curriculum) only adds fields: every stored value is kept, and the new ones take their defaults.
      migrate: (old, version) => {
        const s = old as Partial<Settings>
        return (version < 2 && s.wood === 'rosewood' ? { ...s, wood: 'engraved' } : s) as Settings & {
          set: (patch: Partial<Settings>) => void
        }
      },
    },
  ),
)

// Another tab saved its settings: take them, or the next change here would put the old ones back.
globalThis.addEventListener?.('storage', (e) => {
  if (e.key === 'woodshed-settings') void useSettings.persist.rehydrate()
})

/** A hint level that overrides the setting for the necks inside it (Today's hint fade). */
export const HintContext = createContext<HintLevel | null>(null)

/** Theory-engine neck options from the settings. */
export function useNeck(): Required<NeckOptions> {
  const tuning = useSettings((s) => s.tuning)
  const frets = useSettings((s) => s.frets)
  const capo = useSettings((s) => s.capo)
  return useMemo(() => ({ tuning: TUNINGS[tuning], frets, capo }), [tuning, frets, capo])
}

/** CAGED shapes and boxes assume the standard intervals between strings. */
export const standardIntervals = (t: TuningId) => t === 'standard' || t === 'half-step-down'
