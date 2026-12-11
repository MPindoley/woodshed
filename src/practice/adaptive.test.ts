import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { accuracy, grooveRep, hintFor, ladder, startTempo } from './adaptive'

const DAY = 24 * 3600 * 1000
const T0 = new Date(2026, 11, 10, 18).getTime()
let n = 0
const rep = (bpm: number, result: Attempt['result'], day = 0, extra: Partial<Attempt> = {}): Attempt => ({
  exercise: 'rhythm-motion',
  item: '8 bars',
  time: T0 + day * DAY + n++ * 1000,
  result,
  source: result === 'pass' ? 'mic' : 'self',
  bpm,
  ...(result === 'unsure' && { ms: 40 }),
  ...extra,
})
const clean = (bpm: number, k: number, day = 0) => Array.from({ length: k }, () => rep(bpm, 'pass', day))

describe('ladder', () => {
  it('adds 4 bpm after 3 clean reps and drops 8 after 2 unclean reps in a row', () => {
    expect(ladder(60, [])).toBe(60)
    expect(ladder(60, clean(60, 2))).toBe(60)
    expect(ladder(60, clean(60, 3))).toBe(64)
    expect(ladder(60, [...clean(60, 3), ...clean(64, 3)])).toBe(68)
    expect(ladder(68, [rep(68, 'unsure')])).toBe(68)
    expect(ladder(68, [rep(68, 'unsure'), rep(68, 'miss')])).toBe(60)
    // A clean rep breaks the unclean run.
    expect(ladder(68, [rep(68, 'miss'), rep(68, 'pass'), rep(68, 'miss')])).toBe(68)
  })

  it('follows a tempo the player set by hand, and ignores untimed reps', () => {
    expect(ladder(60, [rep(60, 'pass'), rep(60, 'pass'), rep(72, 'pass')])).toBe(72)
    expect(ladder(60, [...clean(60, 2), rep(60, 'unsure', 0, { ms: undefined }), rep(60, 'pass')])).toBe(64)
  })

  it('never goes below 40 bpm', () => {
    expect(ladder(44, [rep(44, 'miss'), rep(44, 'miss')])).toBe(40)
  })
})

describe('startTempo', () => {
  it('starts at 60% of the target the first time', () => {
    expect(startTempo([], 100)).toBe(60)
    expect(startTempo([], 90)).toBe(54)
  })

  it('starts where the last session ended, or 8 bpm under it after a session under 80%', () => {
    expect(startTempo([...clean(60, 3, -1), ...clean(64, 2, -1)], 100)).toBe(64)
    expect(startTempo([...clean(60, 3, -2), ...clean(64, 1, -1), rep(64, 'miss', -1)], 100)).toBe(56)
    expect(startTempo([...clean(60, 3, -1), rep(64, 'pass', -1), rep(64, 'miss', -1)], 100)).toBe(64)
  })
})

describe('accuracy', () => {
  it('counts passes over graded tries, leaving out untimed unsure reps', () => {
    expect(accuracy([])).toBeNull()
    expect(accuracy([rep(60, 'pass'), rep(60, 'miss'), rep(60, 'unsure')])).toBeCloseTo(1 / 3)
    expect(accuracy([rep(60, 'pass'), rep(60, 'unsure', 0, { ms: undefined })])).toBe(1)
  })
})

describe('hintFor', () => {
  const tries = (hint: Attempt['hint'], pass: number, miss: number) => [
    ...Array.from({ length: pass }, () => rep(0, 'pass', 0, { hint })),
    ...Array.from({ length: miss }, () => rep(0, 'miss', 0, { hint })),
  ]

  it('starts at full labels', () => {
    expect(hintFor([])).toBe('full')
    expect(hintFor([rep(0, 'pass')])).toBe('full')
  })

  it('steps down a level once the last 20 at a level are 90% right', () => {
    expect(hintFor(tries('full', 17, 2))).toBe('full')
    expect(hintFor(tries('full', 18, 2))).toBe('dots')
    expect(hintFor([...tries('full', 20, 0), ...tries('dots', 18, 2)])).toBe('ghost')
    expect(hintFor(tries('ghost', 20, 0))).toBe('hidden')
    expect(hintFor(tries('hidden', 20, 0))).toBe('hidden')
  })

  it('steps back a level when the last 10 fall under 70%', () => {
    expect(hintFor([...tries('full', 20, 0), ...tries('dots', 6, 4)])).toBe('full')
    expect(hintFor([...tries('full', 20, 0), ...tries('dots', 7, 3)])).toBe('dots')
    expect(hintFor(tries('full', 0, 10))).toBe('full')
  })

  it('counts only the run at the current level, so a step back does not bounce straight down again', () => {
    expect(hintFor([...tries('full', 20, 0), ...tries('dots', 6, 4), ...tries('full', 5, 0)])).toBe('full')
  })
})

describe('grooveRep', () => {
  const hits = (onTime: number, off: number) => [
    ...Array.from({ length: onTime }, (_, i) => (i % 2 ? 10 : -12)),
    ...Array.from({ length: off }, () => 55),
  ]
  it('is clean when 80% of the hits land within ±30 ms', () => {
    expect(grooveRep(hits(8, 2), true)).toEqual({ result: 'pass', ms: 10 })
    expect(grooveRep(hits(7, 3), true)).toEqual({ result: 'unsure', ms: 10 })
  })
  it('is unsure without calibration, and says nothing with under 8 hits', () => {
    expect(grooveRep(hits(10, 0), false)).toEqual({ result: 'unsure' })
    expect(grooveRep(hits(7, 0), true)).toBeNull()
  })
})
