import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { reentryRoutine, suggestStage } from './reentry'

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
    expect(r).toMatchObject({ stage: 2, groove: 'gap', ear: 'degrees', climb: 'triads', box: 1, key: 'C' })
    expect(r.capstone).toBeUndefined()
    expect(r.blocks.find((b) => b.id === 'box')!.goal).toBe('Climb C minor pentatonic, box 1')
  })
})

describe('suggestStage', () => {
  it('suggests stage 2 with nothing to go on', () => {
    expect(suggestStage([])).toBe(2)
  })

  it('suggests stage 3 when notes are fast and right and triads are right', () => {
    expect(suggestStage([...notes(), ...triads])).toBe(3)
    expect(suggestStage([...notes(3200), ...triads])).toBe(2)
    expect(suggestStage([...notes(), at('notes-find', 'miss'), ...triads])).toBe(2)
    expect(suggestStage(notes())).toBe(2)
    // Self-graded finds have no time to go on.
    expect(suggestStage([...many(10, 'notes-find', 'pass'), ...triads])).toBe(2)
  })

  it('never counts an unsure try as a miss', () => {
    expect(suggestStage([...notes(), ...many(5, 'notes-find', 'unsure', 40), ...triads])).toBe(3)
  })

  it('suggests stage 4 when the box and the degrees are right too, and never more', () => {
    expect(suggestStage([...notes(), ...triads, ...box, ...degrees])).toBe(4)
    expect(
      suggestStage([
        ...notes(),
        ...triads,
        ...box,
        ...degrees,
        ...degrees.map((a) => ({ ...a, result: 'miss' as const })),
      ]),
    ).toBe(3)
    expect(suggestStage([...notes(), ...triads, ...degrees])).toBe(3)
    expect(suggestStage([...notes(3500), ...triads, ...box, ...degrees])).toBe(2)
  })
})
