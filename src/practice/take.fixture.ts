// Synthetic takes for the take and card tests.
import { parseBars, realize } from '../theory/numbers'
import type { Take } from './take'

export const chartOf = (text: string, tonic: string) => parseBars(text).map((bar) => realize(bar, tonic))

export const barsOf = (n: number, length = 2, t0 = 10) =>
  Array.from({ length: n }, (_, index) => ({ index, time: t0 + index * length, length }))

export const n = (midi: number, start: number, end = start + 0.2) => ({ midi, start, end })

/** 1 5 6- 4 in G, 8ths, 120 bpm: a bar is 2 s, a beat 0.5 s, a grid step 0.25 s. Bars start at 10, 12, 14… */
export const popTake = (notes: Take['notes'], bars = 8): Take => ({
  key: { tonic: 'G', mode: 'major' },
  chart: chartOf('1 5 6- 4', 'G'),
  feel: { beats: 4, steps: 2, swing: 0 },
  bars: barsOf(bars),
  notes,
  frames: [],
  timed: true,
})
