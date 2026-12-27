import type { IntervalRole } from '../theory/types'

export type MarkerShape = 'square' | 'circle' | 'diamond' | 'ring'

/**
 * One color and one marker shape per interval family, everywhere in the app (see CLAUDE.md). Families that share a
 * shape also carry an ink bar at their own angle, drawn whenever the marker's text doesn't say the degree (dots, no
 * labels, note names, finger numbers, the legend):
 *
 *   3rd ● and 9th ◆   falling \
 *   5th ● and 11th ◆  level —
 *   7th ● and 13th ◆  rising /
 *
 * None is upright: beside a label only the ends of the bar show, and the markers on the next strings would cover them.
 * The root (square) and the altered notes (ring) have a shape of their own and no bar.
 */
export const INTERVAL_STYLE: Record<
  IntervalRole,
  {
    color: string
    shape: MarkerShape
    label: string
    /** Label ink inside a filled marker. */
    ink: string
    /** The angle of the ink bar, in degrees clockwise from level. */
    bar?: number
  }
> = {
  root: { color: 'var(--color-int-root)', shape: 'square', label: 'Root', ink: 'var(--color-marker-ink)' },
  third: {
    color: 'var(--color-int-third)',
    shape: 'circle',
    label: '3rd',
    ink: 'var(--color-marker-ink-third)',
    bar: 45,
  },
  fifth: {
    color: 'var(--color-int-fifth)',
    shape: 'circle',
    label: '5th',
    ink: 'var(--color-marker-ink)',
    bar: 0,
  },
  seventh: {
    color: 'var(--color-int-seventh)',
    shape: 'circle',
    label: '7th',
    ink: 'var(--color-marker-ink)',
    bar: -45,
  },
  ninth: {
    color: 'var(--color-int-ninth)',
    shape: 'diamond',
    label: '9th',
    ink: 'var(--color-marker-ink)',
    bar: 45,
  },
  eleventh: {
    color: 'var(--color-int-eleventh)',
    shape: 'diamond',
    label: '11th',
    ink: 'var(--color-marker-ink)',
    bar: 0,
  },
  thirteenth: {
    color: 'var(--color-int-thirteenth)',
    shape: 'diamond',
    label: '13th',
    ink: 'var(--color-marker-ink)',
    bar: -45,
  },
  altered: {
    color: 'var(--color-int-altered)',
    shape: 'ring',
    label: 'Altered',
    ink: 'var(--color-int-altered)',
  },
}

/** Muted chord-function palette for progression timelines only, never fretboard markers. */
export const FUNCTION_STYLE = {
  tonic: { color: 'var(--color-fn-tonic)', short: 'T' },
  subdominant: { color: 'var(--color-fn-subdominant)', short: 'S' },
  dominant: { color: 'var(--color-fn-dominant)', short: 'D' },
  other: { color: 'var(--color-fn-other)', short: '·' },
} as const
