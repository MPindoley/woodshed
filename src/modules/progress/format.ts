import type { KeyboardEvent } from 'react'
import { formatDay } from '../../practice/calendar'

/** 'Sat, Dec 19' (the reader's locale). */
export const day = (date: string) => formatDay(date, { weekday: 'short', month: 'short', day: 'numeric' })
/** 'Dec 19'. */
export const shortDay = (date: string) => formatDay(date, { month: 'short', day: 'numeric' })
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`
export const pct = (x: number) => `${Math.round(100 * x)}%`
const signed = (x: number) => `${x >= 0.5 ? '+' : x <= -0.5 ? '−' : ''}${Math.round(Math.abs(x))}`
/** A signed timing offset: '+12 ms' late, '−8 ms' early. */
export const signedMs = (ms: number) => `${signed(ms)} ms`
/** A signed tuning offset in whole cents: '+12¢' sharp, '−8¢' flat. */
export const signedCents = (cents: number) => `${signed(cents)}¢`

/** Enter and Space press an SVG button, as they would a real one. */
export const pressKeys = (go: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  e.stopPropagation()
  go()
}
