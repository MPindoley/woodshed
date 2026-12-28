import { createContext, useMemo } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { localDate } from '../practice/calendar'
import type { UnitId } from '../practice/course'
import { levelOfStage, type LevelId } from '../practice/curriculum'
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
  /** The curriculum level Today follows; null until picked (Today then follows level 1). */
  level: LevelId | null
  /** The local day that level began (its first capstone waits for it); null when it began before this was kept. */
  levelSince: string | null
  /** The level the re-entry check placed, as confirmed. */
  placed: LevelId | null
  /** The week's focus line from the weekly review; `week` is that week's Monday. The routine leans toward `lean`. */
  focus: { week: string; text: string; lean?: Lean } | null
  /** The capstone weekday: 0 = Monday … 6 = Sunday. */
  capstoneDay: number
  /** The open level Matt said "Not yet" to: Today doesn't offer it again (a higher one is offered). */
  declined: LevelId | null
  /** The course units set aside for later (the Course page brings them back). */
  later: UnitId[]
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
      level: null,
      levelSince: null,
      placed: null,
      focus: null,
      capstoneDay: 4,
      declined: null,
      later: [],
      set: (patch) =>
        set((s) =>
          patch.level && patch.level !== s.level ? { ...patch, levelSince: localDate(Date.now()) } : patch,
        ),
    }),
    {
      name: 'woodshed-settings',
      version: 4,
      // v2 (the Engraved look): the old default rosewood neck becomes the engraved one; maple stays a choice.
      // v3 (the curriculum) only adds fields: every stored value is kept, and the new ones take their defaults.
      // v4 (the course): the stages 2 to 7 became levels 1 to 8.
      migrate: (old, version) => {
        const { stage, stageSince, ...s } = old as Partial<Settings> & {
          stage?: number | null
          stageSince?: string | null
        }
        if (version < 2 && s.wood === 'rosewood') s.wood = 'engraved'
        if (version < 4) {
          const level = (n?: number | null) => (n ? levelOfStage(n) : null)
          Object.assign(s, { level: level(stage), levelSince: stageSince ?? null })
          // A stage once offered came after the capstone before it: now that is the next level.
          const { declined } = s
          Object.assign(s, {
            placed: level(s.placed),
            declined: declined ? Math.min(7, declined - (declined < 7 ? 1 : 0)) : null,
          })
        }
        return s as Settings & { set: (patch: Partial<Settings>) => void }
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
