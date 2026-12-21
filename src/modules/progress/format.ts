import type { KeyboardEvent } from 'react'
import { CARDS } from '../../practice/cards'
import { formatDay } from '../../practice/calendar'
import { STAGES } from '../../practice/curriculum'

const NAMES: Record<string, string> = {
  'notes-find': 'Find the note',
  'triads-climb': 'Climb the key',
  'triads-find': 'Find triads',
  'triads-progression': 'Triad progressions',
  'scales-box': 'Pentatonic box',
  'rhythm-motion': 'Constant motion',
  'rhythm-gap': 'Gap click',
  'ear-degree-name': 'Drone degrees, named',
  'ear-degree-sing': 'Drone degrees, sung',
  'ear-degree-play': 'Drone degrees, played',
  'ear-interval-name': 'Intervals, named',
  'ear-interval-sing': 'Intervals, sung',
  'ear-interval-play': 'Intervals, played',
  'ear-sing-play': 'Sing to fret',
  'ear-call-sing': 'Call and response, sung',
  'ear-call-play': 'Call and response, played',
  'ear-progression': 'Progressions by ear',
  'review-degree-name': 'Degree card',
  'review-formula': 'Chord formula card',
  'review-progression': 'Progression card',
  create: 'Create',
}

/** A saved exercise id in words: 'solo-thirds' → 'Solo: Chord tones, 3rd on beat 1'. */
export function drillName(exercise: string) {
  const solo = /^solo-(.+)$/.exec(exercise)?.[1]
  if (solo) return `Solo: ${CARDS.find((c) => c.id === solo)?.title ?? solo}`
  const capstone = STAGES.find((s) => s.capstone.exercise === exercise)?.capstone
  if (capstone) return `Capstone ${capstone.stage}: ${capstone.title}`
  return NAMES[exercise] ?? exercise
}

/** 'Sat, Dec 19' (the reader's locale). */
export const day = (date: string) => formatDay(date, { weekday: 'short', month: 'short', day: 'numeric' })
/** 'Dec 19'. */
export const shortDay = (date: string) => formatDay(date, { month: 'short', day: 'numeric' })
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`
export const pct = (x: number) => `${Math.round(100 * x)}%`
/** A signed timing offset: '+12 ms' late, '−8 ms' early. */
export const signedMs = (ms: number) => `${ms > 0 ? '+' : ms < 0 ? '−' : ''}${Math.abs(Math.round(ms))} ms`

/** Enter and Space press an SVG button, as they would a real one. */
export const pressKeys = (go: () => void) => (e: KeyboardEvent) => {
  if (e.key !== 'Enter' && e.key !== ' ') return
  e.preventDefault()
  e.stopPropagation()
  go()
}
