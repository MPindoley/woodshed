import type { CagedLetter } from '../theory/caged'
import { QUALITIES, type QualityId } from '../theory/chords'
import { intervalName } from '../theory/intervals'
import { SCALES, type ScaleId } from '../theory/scales'
import { STRING_SETS, TRIAD_QUALITIES, type StringSet, type TriadQuality } from '../theory/triads'

/** Option lists for selects, built from the theory catalogs so they never drift. */
export const QUALITY_OPTIONS = (Object.keys(QUALITIES) as QualityId[]).map(
  (id) => [id, `${QUALITIES[id].symbol || 'maj'} · ${QUALITIES[id].name}`] as const,
)
export const SCALE_OPTIONS = (Object.keys(SCALES) as ScaleId[]).map((id) => [id, SCALES[id].name] as const)
export const TRIAD_OPTIONS = TRIAD_QUALITIES.map(
  (q) => [q, QUALITIES[q].name] as const,
) as readonly (readonly [TriadQuality, string])[]
export const SET_OPTIONS = Object.keys(STRING_SETS) as StringSet[]
export const INVERSION_NAMES = ['Root position', '1st inversion', '2nd inversion'] as const
export const INTERVAL_OPTIONS = ['b2', '2', 'b3', '3', '4', 'b5', '5', '#5', '6', 'b7', '7'].map(
  (d) => [d, `${d} · ${intervalName(d)}`] as const,
)
export const LETTER_OPTIONS: CagedLetter[] = ['C', 'A', 'G', 'E', 'D']
