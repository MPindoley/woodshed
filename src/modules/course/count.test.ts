import { describe, expect, it } from 'vitest'
import type { Attempt } from '../../data/db'
import { CHECKS, count } from './count'

type Try = Pick<Attempt, 'exercise' | 'result' | 'source' | 'ms'>
const tries = (n: number, exercise: string, over: Partial<Try> = {}): Try[] =>
  Array.from({ length: n }, () => ({ exercise, result: 'pass', source: 'mic', ...over }))
const miss = { result: 'miss', source: 'self' } as const
const states = (unit: '1.1' | '1.6' | '2.4', t: Try[]) => count(CHECKS[unit], t).parts.map((p) => p.state)

describe('check 1.1: 20 notes, 18 right, half in under 3 s', () => {
  const find = (n: number, over?: Partial<Try>) => tries(n, 'notes-find', over)

  it('stays open until the 20th note', () => {
    const c = count(CHECKS['1.1'], [...find(18, { ms: 2000 }), ...find(1, miss)])
    expect(c.result).toBeNull()
    expect(c.parts[0]).toMatchObject({ n: 19, right: 18, state: 'open' })
  })
  it('passes with 18 of 20 and a median of 3 s', () => {
    const c = count(CHECKS['1.1'], [...find(9, { ms: 1000 }), ...find(9, { ms: 5000 }), ...find(2, miss)])
    expect(c.result).toBe('pass')
    expect(c.parts[0]!.medianMs).toBe(3000)
  })
  it('misses when half of them took longer', () => {
    const c = count(CHECKS['1.1'], [...find(9, { ms: 2000 }), ...find(11, { ms: 3100 })])
    expect(c.result).toBe('miss')
    expect(c.text).toBe('20 of 20 notes, median 3.1 s')
  })
  it('is over at the third miss: 18 is out of reach', () => {
    expect(count(CHECKS['1.1'], [...find(4), ...find(2, miss)]).result).toBeNull()
    expect(count(CHECKS['1.1'], [...find(4), ...find(3, miss)]).result).toBe('miss')
  })
  it('lets the 18 decide when nothing was timed, and says so', () => {
    const c = count(CHECKS['1.1'], [...find(18, { source: 'self' }), ...find(2, miss)])
    expect(c.result).toBe('pass')
    expect(c.text).toBe('18 of 20 notes, speed not measured')
  })
  it('takes the median of the timed ones only', () => {
    const c = count(CHECKS['1.1'], [...find(3, { ms: 2500 }), ...find(17, { source: 'self' })])
    expect(c.parts[0]!.medianMs).toBe(2500)
    expect(c.result).toBe('pass')
  })
  it('leaves out what the mic was unsure of, and other drills', () => {
    const c = count(CHECKS['1.1'], [...find(5, { result: 'unsure' }), ...tries(9, 'triads-find'), ...find(1)])
    expect(c.parts[0]).toMatchObject({ n: 1, right: 1 })
  })
})

describe('check 1.6: 20 degrees, 10 triads, three progressions', () => {
  const named = (n: number, right: number, exercise: string) => [
    ...tries(right, exercise, { source: 'answer' }),
    ...tries(n - right, exercise, { source: 'answer', result: 'miss' }),
  ]
  const degrees = named(20, 18, 'ear-degree-name')
  const triads = named(10, 9, 'ear-quality-name')

  it('goes part by part', () => {
    expect(states('1.6', [])).toEqual(['open', 'open', 'open'])
    expect(states('1.6', degrees)).toEqual(['met', 'open', 'open'])
    expect(states('1.6', [...degrees, ...triads])).toEqual(['met', 'met', 'open'])
  })
  it('passes once all three have', () => {
    const c = count(CHECKS['1.6'], [...degrees, ...triads, ...named(3, 3, 'ear-progression')])
    expect(c.result).toBe('pass')
    expect(c.text).toBe('18 of 20 degrees · 9 of 10 triads · 3 of 3 progressions')
  })
  it('is over as soon as one part is out of reach', () => {
    expect(count(CHECKS['1.6'], named(3, 0, 'ear-degree-name')).result).toBe('miss')
    expect(count(CHECKS['1.6'], [...degrees, ...named(2, 0, 'ear-quality-name')]).result).toBe('miss')
    const oneWrong = [...degrees, ...triads, ...named(1, 0, 'ear-progression')]
    expect(count(CHECKS['1.6'], oneWrong).result).toBe('miss')
  })
})

describe('check 2.4: 10 bends in at most 12 tries, 5 vibratos in at most 6', () => {
  it('ends a part at its tenth good bend, without the spare tries', () => {
    expect(states('2.4', tries(9, 'tech-bend'))).toEqual(['open', 'open'])
    expect(states('2.4', tries(10, 'tech-bend'))).toEqual(['met', 'open'])
  })
  it('allows two bends and one vibrato to miss', () => {
    const bends = [...tries(2, 'tech-bend', miss), ...tries(10, 'tech-bend')]
    const shakes = [...tries(1, 'tech-vibrato', miss), ...tries(5, 'tech-vibrato')]
    const c = count(CHECKS['2.4'], [...bends, ...shakes])
    expect(c.result).toBe('pass')
    expect(c.text).toBe('10 of 12 bends · 5 of 6 vibratos')
    expect(count(CHECKS['2.4'], tries(3, 'tech-bend', miss)).result).toBe('miss')
  })
})

describe('who graded it', () => {
  const by = (...sources: Try['source'][]) =>
    count(
      CHECKS['1.1'],
      sources.map((source) => ({ exercise: 'notes-find', result: 'pass', source })),
    ).source
  it('is the mic only when it heard every one', () => {
    expect(by('mic', 'mic')).toBe('mic')
    expect(by('mic', 'self')).toBe('self')
    expect(by('answer', 'answer')).toBe('answer')
    expect(by('answer', 'self')).toBe('self')
  })
})
