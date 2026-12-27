import { Note } from 'tonal'
import { formatBars, parseBars, renumber } from './numbers'
import type { Key } from './types'

/**
 * Common progressions as chart text in Nashville numbers, each with a style that suits it (an id in audio/styles).
 * `minor` is the chart in a minor key, written from the minor tonic; a chart without one is hidden there.
 */
export const PROGRESSIONS = [
  { name: 'Pop: 1 5 6- 4', text: '1 5 6- 4', minor: 'b3 b7 1- b6', style: 'pop' },
  { name: 'Pop: 1 4 6- 5', text: '1 4 6- 5', minor: 'b3 b6 1- b7', style: 'pop' },
  { name: 'Pop: 4 1 5 6-', text: '4 1 5 6-', minor: 'b6 b3 b7 1-', style: 'pop' },
  { name: 'Three chords: 1 4 5 1', text: '1 4 5 1', style: 'country' },
  { name: 'Minor home: 6- 4 1 5', text: '6- 4 1 5', minor: '1- b6 b3 b7', style: 'pop68' },
  {
    name: '12-bar blues',
    text: '17 47 17 17 47 47 17 17 57 47 17 57',
    minor: '1-7 4-7 1-7 1-7 4-7 4-7 1-7 1-7 b67 57 1-7 57',
    style: 'shuffle',
  },
  {
    name: 'Slow 12-bar blues',
    text: '17 47 17 17 47 47 17 17 57 47 17 (17 57)',
    minor: '1-7 4-7 1-7 1-7 4-7 4-7 1-7 1-7 b67 57 1-7 (1-7 57)',
    style: 'slowBlues',
  },
  { name: '8-bar blues', text: '17 57 47 47 17 57 17 57', style: 'shuffle' },
  { name: '2- 5 1', text: '2-7 57 1maj7 1maj7', minor: '2ø 57 1-7 1-7', style: 'neoSoul' },
  { name: '1 6- 2- 5', text: '1 6- 2- 5', style: 'ballad' },
  { name: 'Mixolydian: 1 b7 4', text: '1 b7 4 1', style: 'country' },
  { name: 'Neo-soul: 4maj7 3-7 2-7 1maj7', text: '4maj7 3-7 2-7 1maj7', style: 'neoSoul' },
  { name: 'Borrowed 4-', text: '1 4 4- 1', style: 'ballad' },
  { name: 'Borrowed b6 b7', text: '1 b6 b7 1', style: 'pop' },
  { name: 'Secondary dominants', text: '1 37 6- 17 4 27 57 1', style: 'country' },
  { name: 'Funk vamp: 1-7 47', text: '1-7 1-7 47 47', minor: '1-7 1-7 47 47', style: 'funk' },
] as const

type Numbering = 'relative' | 'tonic'

/** A library chart's text in a key, in the key's numbering; undefined where a minor key hides it. */
export function chartFor(p: { text: string; minor?: string }, key: Key, numbering: Numbering) {
  if (key.mode === 'major') return p.text
  if (!p.minor || numbering === 'tonic') return p.minor
  return formatBars(renumber(parseBars(p.minor), key.tonic, Note.transpose(key.tonic, '3m')))
}

/** The chart when the key moves: a library chart takes its version there; anything else stays as typed. */
export function moveChart(text: string, from: Key, to: Key, numbering: Numbering): string {
  const p = PROGRESSIONS.find((x) => chartFor(x, from, numbering) === text)
  return (p && chartFor(p, to, numbering)) ?? text
}
