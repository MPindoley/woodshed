import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { DEGREE_SETS } from '../theory/ear'
import { PROGRESSIONS } from '../theory/progressions'
import { MAJOR_KEYS } from '../theory/scales'
import { addDays } from './calendar'
import { CARDS } from './cards'
import { capstoneDue, openLevel, LEVELS, levelKey, levelOf, levelOfStage } from './curriculum'

const at = (exercise: string, result: Attempt['result'], time = 0): Attempt => ({
  exercise,
  item: '',
  time,
  result,
  source: 'self',
})

describe('LEVELS', () => {
  it('runs levels 1 to 8; the capstones keep the ids they were saved under', () => {
    expect(LEVELS.map((s) => s.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    for (const s of LEVELS) expect(levelOf(s.id)).toBe(s)
    expect(LEVELS.map((s) => s.capstone?.id)).toEqual([2, 3, 4, 5, undefined, 6, undefined, 7])
    for (const { capstone: c } of LEVELS) if (c) expect(c.exercise).toBe(`capstone-${c.id}`)
  })

  it('turns each old stage into the level that took its capstone', () => {
    expect([2, 3, 4, 5, 6, 7].map(levelOfStage)).toEqual([1, 2, 3, 4, 6, 8])
    for (const stage of [2, 3, 4, 5, 6, 7]) expect(levelOf(levelOfStage(stage)).capstone?.id).toBe(stage)
  })

  it('names only charts, cards, keys and ear sets that exist', () => {
    const charts = new Set<string>(PROGRESSIONS.map((p) => p.name))
    for (const s of LEVELS) {
      for (const c of s.charts) expect(c === 'own' || charts.has(c), c).toBe(true)
      for (const c of s.cards)
        expect(
          CARDS.some((x) => x.id === c),
          c,
        ).toBe(true)
      if (s.keys !== 'circle') for (const k of s.keys) expect(MAJOR_KEYS).toContain(k)
      expect(DEGREE_SETS[s.earSet]).toBeDefined()
    }
  })

  it('adds review decks level by level and never drops one', () => {
    expect(LEVELS.map((s) => s.decks)).toEqual([
      ['fret', 'triad', 'signature'],
      ['fret', 'triad', 'signature', 'degree', 'lick'],
      ['fret', 'triad', 'signature', 'degree', 'lick', 'progression'],
      ['fret', 'triad', 'signature', 'degree', 'lick', 'progression'],
      ...Array(4).fill(['fret', 'triad', 'signature', 'degree', 'lick', 'progression', 'seventh']),
    ])
  })

  it('follows the plan’s table', () => {
    const s3 = levelOf(2)
    expect(s3.name).toBe('Blues language')
    expect(s3.keys).toEqual(['A', 'E', 'G'])
    expect(s3.climb).toBe('boxes')
    expect(s3.earSet).toBe('blues')
    expect(s3.charts).toEqual(['12-bar blues', 'Slow 12-bar blues'])
    expect(s3.cards).toEqual(['bends', 'space', 'string', 'three', 'mix', 'aab'])
    expect(levelOf(1).charts).toEqual(['Three chords: 1 4 5 1', 'Pop: 1 5 6- 4'])
    expect(levelOf(1).cards).toEqual(['thirds', 'three'])
    expect(levelOf(4).keys).toEqual(['E', 'A', 'D', 'G'])
    expect(levelOf(6).climb).toBe('boxes')
    expect(levelOf(8).charts).toEqual(['own'])
    expect(LEVELS.map((s) => s.earSet)).toEqual([
      'chordTones',
      'blues',
      'major',
      'major',
      ...Array(4).fill('chromatic'),
    ])
  })
})

describe('openLevel', () => {
  it('is level 1 with nothing placed or passed', () => {
    expect(openLevel(undefined, [])).toBe(1)
    expect(openLevel(null, [at('capstone-2', 'miss'), at('capstone-2', 'unsure')])).toBe(1)
  })

  it('is the placed level or the one after the highest capstone passed, whichever is higher', () => {
    expect(openLevel(3, [])).toBe(3)
    expect(openLevel(undefined, [at('capstone-2', 'pass')])).toBe(2)
    expect(openLevel(3, [at('capstone-2', 'pass')])).toBe(3)
    expect(openLevel(2, [at('capstone-2', 'pass'), at('capstone-4', 'pass')])).toBe(4)
    expect(openLevel(undefined, [at('capstone-6', 'pass')])).toBe(7)
    expect(openLevel(undefined, [at('solo-thirds', 'pass')])).toBe(1)
  })

  it('never goes past level 8', () => {
    expect(openLevel(6, [at('capstone-7', 'pass')])).toBe(8)
  })
})

describe('levelKey', () => {
  it('moves around the circle of fifths weekly at circle levels, as Today always has', () => {
    for (let d = 0; d < 7; d++) expect(levelKey(1, addDays('2026-12-07', d))).toBe('C')
    expect(levelKey(1, '2026-12-14')).toBe('G')
    expect(levelKey(3, '2026-12-06')).toBe('F')
  })

  it('rotates a level’s own keys weekly', () => {
    const weeks = [0, 1, 2, 3, -1].map((w) => levelKey(2, addDays('2026-12-07', 7 * w)))
    expect(weeks).toEqual(['A', 'E', 'G', 'A', 'G'])
    expect([0, 1, 2, 3, 4].map((w) => levelKey(4, addDays('2026-12-09', 7 * w)))).toEqual([
      'E',
      'A',
      'D',
      'G',
      'E',
    ])
  })
})

describe('capstoneDue', () => {
  // Monday 2026-12-14 … Sunday 2026-12-20; a try at 7 pm local on `date`.
  const week = [0, 1, 2, 3, 4, 5, 6].map((d) => addDays('2026-12-14', d))
  const on = (date: string, result: Attempt['result'], exercise = 'capstone-2') =>
    at(exercise, result, new Date(`${date}T19:00`).getTime())

  it('is up from Friday, or the first session after it, until it is tried that week', () => {
    const triedLastFriday = [on('2026-12-11', 'miss')]
    expect(week.map((d) => capstoneDue(1, d, triedLastFriday))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
    ])
    // Nothing played since Friday: the next session (Monday) runs it; played on Saturday, it waits for Friday.
    expect(capstoneDue(1, '2026-12-21', triedLastFriday, 4, '2026-12-17')).toBe(true)
    expect(capstoneDue(1, '2026-12-21', triedLastFriday, 4, '2026-12-19')).toBe(false)
    // Tried on Saturday: done for that week, up again the next Friday.
    const triedSaturday = [...triedLastFriday, on('2026-12-19', 'miss')]
    expect(capstoneDue(1, '2026-12-20', triedSaturday)).toBe(false)
    expect(capstoneDue(1, '2026-12-24', triedSaturday)).toBe(false)
    expect(capstoneDue(1, '2026-12-25', triedSaturday)).toBe(true)
  })

  it('counts any saved try; a first session before the capstone day does not run it', () => {
    expect(capstoneDue(1, '2026-12-16', [])).toBe(false)
    expect(capstoneDue(1, '2026-12-16', [], 4, '2026-12-10')).toBe(true)
    expect(capstoneDue(1, '2026-12-18', [on('2026-12-18', 'unsure')])).toBe(false)
  })

  it('stays passed in later weeks, and only this level’s capstone counts', () => {
    expect(capstoneDue(1, '2026-12-25', [on('2026-12-11', 'pass')])).toBe(false)
    expect(capstoneDue(2, '2026-12-25', [on('2026-12-11', 'pass')])).toBe(true)
    expect(capstoneDue(2, '2026-12-25', [on('2026-12-25', 'miss')])).toBe(true)
  })

  it('waits for the first capstone day at least 3 days after the level began', () => {
    const due = (date: string, began: string, lastPlayed?: string) =>
      capstoneDue(1, date, [], 4, lastPlayed, began)
    // Begun on Friday the 18th or on the weekend: not that week, nor early in the next one, but the Friday after.
    for (const began of ['2026-12-18', '2026-12-19', '2026-12-20']) {
      expect(due(began, began)).toBe(false)
      expect(due('2026-12-20', began)).toBe(false)
      expect(due('2026-12-21', began, '2026-12-17')).toBe(false)
      expect(due('2026-12-25', began)).toBe(true)
    }
    // Tuesday to Friday is 3 days; from Wednesday it is the Friday after.
    expect(due('2026-12-18', '2026-12-15')).toBe(true)
    expect(due('2026-12-18', '2026-12-16')).toBe(false)
    // A capstone day missed still runs at the next session, once it counted.
    expect(due('2026-12-28', '2026-12-18', '2026-12-24')).toBe(true)
  })

  it('follows the chosen capstone day', () => {
    const triedSunday = [on('2026-12-13', 'miss')]
    expect(week.map((d) => capstoneDue(1, d, triedSunday, 6))).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ])
    expect(week.map((d) => capstoneDue(1, d, triedSunday, 0)).every(Boolean)).toBe(true)
  })
})
