import type { IntervalRole } from '../theory/types'

export type MarkerShape = 'square' | 'circle' | 'diamond' | 'ring'

/** One color and one marker shape per interval family, everywhere in the app (see CLAUDE.md). */
export const INTERVAL_STYLE: Record<IntervalRole, { color: string; shape: MarkerShape; label: string }> = {
  root: { color: 'var(--color-int-root)', shape: 'square', label: 'Root' },
  third: { color: 'var(--color-int-third)', shape: 'circle', label: '3rd' },
  fifth: { color: 'var(--color-int-fifth)', shape: 'circle', label: '5th' },
  seventh: { color: 'var(--color-int-seventh)', shape: 'circle', label: '7th' },
  ninth: { color: 'var(--color-int-ninth)', shape: 'diamond', label: '9th' },
  eleventh: { color: 'var(--color-int-eleventh)', shape: 'diamond', label: '11th' },
  thirteenth: { color: 'var(--color-int-thirteenth)', shape: 'diamond', label: '13th' },
  altered: { color: 'var(--color-int-altered)', shape: 'ring', label: 'Altered' },
}

/** Muted chord-function palette for progression timelines only, never fretboard markers. */
export const FUNCTION_STYLE = {
  tonic: { color: 'var(--color-fn-tonic)', short: 'T' },
  subdominant: { color: 'var(--color-fn-subdominant)', short: 'S' },
  dominant: { color: 'var(--color-fn-dominant)', short: 'D' },
  other: { color: 'var(--color-fn-other)', short: '·' },
} as const
