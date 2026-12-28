import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { reentryRoutine, suggestLevel } from './reentry'

const at = (exercise: string, result: Attempt['result'], ms?: number): Attempt => ({
  exercise,
  item: '',
  time: 0,
  result,
  source: ms === undefined ? 'self' : 'mic',
  ...(ms !== undefined && { ms }),
})
const many = (n: number, exercise: string, result: Attempt['result'], ms?: number) =>
  Array.from({ length: n }, () => at(exercise, result, ms))

const notes = (ms = 2500) => [...many(8, 'notes-find', 'pass', ms), ...many(2, 'notes-find', 'miss')]
const triads = [...many(4, 'triads-climb', 'pass'), at('triads-climb', 'miss')]
const box = [...many(4, 'scales-box', 'pass'), at('scales-box', 'miss')]
const degrees = [...many(4, 'ear-degree-name', 'pass'), at('ear-degree-sing', 'miss')]

describe('reentryRoutine', () => {
  it('runs a short check of every area, about 12 minutes', () => {
    const r = reentryRoutine('2026-12-10')
    expect(r.blocks.map((b) => [b.id, b.minutes])).toEqual([
      ['tune', 1],
      ['groove', 2],
      ['notes', 2],
      ['climb', 2],
      ['box', 2],
      ['ear', 2],
      ['vocab', 1],
    ])
    expect(r).toMatchObject({ level: 1, groove: 'gap', ear: 'degrees', climb: 'triads', box: 1, key: 'C' })
    expect(r.capstone).toBeUndefined()
    expect(r.blocks.find((b) => b.id === 'box')!.goal).toBe('Climb C minor pentatonic, box 1')
  })
})

describe('suggestLevel', () => {
  it('suggests level 1 with nothing to go on', () => {
    expect(suggestLevel([])).toBe(1)
  })

  it('suggests level 2 when notes are fast and right and triads are right', () => {
    expect(suggestLevel([...notes(), ...triads])).toBe(2)
    expect(suggestLevel([...notes(3200), ...triads])).toBe(1)
    expect(suggestLevel([...notes(), at('notes-find', 'miss'), ...triads])).toBe(1)
    expect(suggestLevel(notes())).toBe(1)
    // Self-graded finds have no time to go on.
    expect(suggestLevel([...many(10, 'notes-find', 'pass'), ...triads])).toBe(1)
  })

  it('never counts an unsure try as a miss', () => {
    expect(suggestLevel([...notes(), ...many(5, 'notes-find', 'unsure', 40), ...triads])).toBe(2)
  })

  it('suggests level 3 when the box and the degrees are right too, and never more', () => {
    expect(suggestLevel([...notes(), ...triads, ...box, ...degrees])).toBe(3)
    expect(
      suggestLevel([
        ...notes(),
        ...triads,
        ...box,
        ...degrees,
        ...degrees.map((a) => ({ ...a, result: 'miss' as const })),
      ]),
    ).toBe(2)
    expect(suggestLevel([...notes(), ...triads, ...degrees])).toBe(2)
    expect(suggestLevel([...notes(3500), ...triads, ...box, ...degrees])).toBe(1)
  })
})
