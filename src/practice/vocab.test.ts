import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import type { Lick } from '../theory/licks'
import { stageLicks } from './curriculum'
import {
  learnedLicks,
  lickExercise,
  lickOfTheDay,
  parseLickExercise,
  passedSteps,
  techniqueFor,
} from './vocab'

const lick = (id: string, over: Partial<Lick> = {}): Lick => ({
  id,
  title: id,
  style: 'blues',
  tonic: 'A',
  scale: 'minor-pentatonic',
  tab: '',
  techniques: [],
  fits: '1-7',
  difficulty: 1,
  stage: 3,
  ...over,
})
let t = 0
const at = (exercise: string, result: Attempt['result'] = 'pass'): Attempt => ({
  exercise,
  item: '',
  time: ++t,
  result,
  source: 'mic',
})

describe('lick exercises', () => {
  it('names and parses lick-<id>-<step>, ids with hyphens included', () => {
    expect(lickExercise('slow-burn-2', 'positions')).toBe('lick-slow-burn-2-positions')
    expect(parseLickExercise('lick-slow-burn-2-positions')).toEqual({ id: 'slow-burn-2', step: 'positions' })
    expect(parseLickExercise('lick-x-burst')).toBeUndefined()
    expect(parseLickExercise('ear-call')).toBeUndefined()
  })

  it('counts a step passed by the mic or by Matt, never by an unsure or a miss', () => {
    const tries = [
      at('lick-a-slow', 'unsure'),
      at('lick-a-positions', 'miss'),
      at('lick-a-keys'),
      at('lick-b-slow'),
    ]
    expect([...passedSteps('a', tries)]).toEqual(['keys'])
  })
})

describe('lickOfTheDay', () => {
  const pool = [lick('a'), lick('b'), lick('c')]

  it('is the first lick whose steps 1–3 have not all passed, at its first missing step', () => {
    expect(lickOfTheDay(pool, [])).toEqual({ lick: pool[0], step: 'slow' })
    const tries = [at('lick-a-slow'), at('lick-a-positions'), at('lick-a-keys'), at('lick-b-slow')]
    expect(lickOfTheDay(pool, tries)).toEqual({ lick: pool[1], step: 'positions' })
  })

  it('stays on a lick until steps 1–3 pass, whatever steps 4 and 5 did', () => {
    const tries = [at('lick-a-slow'), at('lick-a-solo'), at('lick-a-variation')]
    expect(lickOfTheDay(pool, tries)).toEqual({ lick: pool[0], step: 'positions' })
  })

  it('revisits the lick played longest ago, in three keys, once every lick is learned', () => {
    const tries = ['c', 'a', 'b'].flatMap((id) =>
      (['slow', 'positions', 'keys'] as const).map((s) => at(lickExercise(id, s))),
    )
    expect(lickOfTheDay(pool, tries)).toEqual({ lick: pool[2], step: 'keys' })
  })

  it('has nothing to offer from an empty pool', () => {
    expect(lickOfTheDay([], [])).toBeUndefined()
  })

  it('puts a lick in the review deck once steps 1–3 pass', () => {
    const tries = [at('lick-b-slow'), at('lick-b-positions'), at('lick-b-keys'), at('lick-a-slow')]
    expect(learnedLicks(pool, tries)).toEqual(['lick:b'])
  })
})

describe('stageLicks', () => {
  const catalog = [
    lick('blues-hard', { difficulty: 3 }),
    lick('blues-easy'),
    lick('funk', { style: 'funk', difficulty: 2, stage: 5 }),
    lick('country', { style: 'country', stage: 5 }),
    lick('mayer', { style: 'mayer', stage: 5 }),
    lick('soul', { style: 'neo-soul', stage: 6 }),
  ]
  const ids = (s: Parameters<typeof stageLicks>[0]) => stageLicks(s, catalog).map((l) => l.id)

  it('draws each stage’s styles, easiest first', () => {
    expect(ids(2)).toEqual(['blues-easy'])
    expect(ids(3)).toEqual(['blues-easy', 'blues-hard'])
    expect(ids(4)).toEqual(['blues-easy'])
    expect(ids(5)).toEqual(['country', 'mayer', 'funk'])
    expect(ids(6)).toEqual(['soul'])
    expect(ids(7)).toHaveLength(6)
  })
})

describe('techniqueFor', () => {
  const bendy = lick('b', { techniques: ['bend', 'vibrato'] })
  const monday = '2026-12-07'
  const tuesday = '2026-12-08'

  it('opens with the lick’s first technique on electric, vibrato when it names none', () => {
    expect(techniqueFor(bendy, 'electric', 3, monday)).toBe('bend')
    expect(techniqueFor(lick('plain'), 'electric', 3, monday)).toBe('vibrato')
    expect(techniqueFor(undefined, 'electric', 2, monday)).toBe('vibrato')
  })

  it('works on double stops at stage 5 on electric', () => {
    expect(techniqueFor(bendy, 'electric', 5, monday)).toBe('double-stop')
  })

  it('swaps in Travis picking or fingerstyle on acoustic days (Travis at stage 5)', () => {
    expect([monday, tuesday].map((d) => techniqueFor(bendy, 'acoustic', 3, d))).toEqual([
      'travis',
      'fingerstyle',
    ])
    expect(techniqueFor(bendy, 'acoustic', 5, tuesday)).toBe('travis')
  })
})
