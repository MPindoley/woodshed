import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { DEGREE_SETS } from '../theory/ear'
import { PROGRESSIONS } from '../theory/progressions'
import { MAJOR_KEYS } from '../theory/scales'
import { addDays } from './calendar'
import { CARDS } from './cards'
import { capstoneDue, openStage, STAGES, stageKey, stageOf } from './curriculum'

const at = (exercise: string, result: Attempt['result'], time = 0): Attempt => ({
  exercise,
  item: '',
  time,
  result,
  source: 'self',
})

describe('STAGES', () => {
  it('runs stages 2 to 7, each with its own capstone', () => {
    expect(STAGES.map((s) => s.id)).toEqual([2, 3, 4, 5, 6, 7])
    for (const s of STAGES) {
      expect(stageOf(s.id)).toBe(s)
      expect(s.capstone.stage).toBe(s.id)
      expect(s.capstone.exercise).toBe(`capstone-${s.id}`)
    }
  })

  it('names only charts, cards, keys and ear sets that exist', () => {
    const charts = new Set<string>(PROGRESSIONS.map((p) => p.name))
    for (const s of STAGES) {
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

  it('adds review decks stage by stage and never drops one', () => {
    expect(STAGES.map((s) => s.decks)).toEqual([
      ['fret', 'triad'],
      ['fret', 'triad', 'degree', 'lick'],
      ['fret', 'triad', 'degree', 'lick', 'progression'],
      ['fret', 'triad', 'degree', 'lick', 'progression'],
      ['fret', 'triad', 'degree', 'lick', 'progression', 'seventh'],
      ['fret', 'triad', 'degree', 'lick', 'progression', 'seventh'],
    ])
  })

  it('follows the plan’s table', () => {
    const s3 = stageOf(3)
    expect(s3.name).toBe('Pentatonic and blues')
    expect(s3.keys).toEqual(['A', 'E', 'G'])
    expect(s3.climb).toBe('boxes')
    expect(s3.earSet).toBe('blues')
    expect(s3.charts).toEqual(['12-bar blues', 'Slow 12-bar blues'])
    expect(s3.cards).toEqual(['bends', 'space', 'string', 'three'])
    expect(stageOf(2).charts).toEqual(['Three chords: 1 4 5 1', 'Pop: 1 5 6- 4'])
    expect(stageOf(2).cards).toEqual(['thirds', 'three'])
    expect(stageOf(5).keys).toEqual(['E', 'A', 'D', 'G'])
    expect(stageOf(6).climb).toBe('boxes')
    expect(stageOf(7).charts).toEqual(['own'])
    expect(STAGES.map((s) => s.earSet)).toEqual([
      'chordTones',
      'blues',
      'major',
      'major',
      'chromatic',
      'chromatic',
    ])
  })
})

describe('openStage', () => {
  it('is stage 2 with nothing placed or passed', () => {
    expect(openStage(undefined, [])).toBe(2)
    expect(openStage(null, [at('capstone-2', 'miss'), at('capstone-2', 'unsure')])).toBe(2)
  })

  it('is the placed stage or one past the highest capstone passed, whichever is higher', () => {
    expect(openStage(4, [])).toBe(4)
    expect(openStage(undefined, [at('capstone-2', 'pass')])).toBe(3)
    expect(openStage(4, [at('capstone-2', 'pass')])).toBe(4)
    expect(openStage(3, [at('capstone-2', 'pass'), at('capstone-4', 'pass')])).toBe(5)
    expect(openStage(undefined, [at('solo-thirds', 'pass')])).toBe(2)
  })

  it('never goes past stage 7', () => {
    expect(openStage(6, [at('capstone-7', 'pass')])).toBe(7)
  })
})

describe('stageKey', () => {
  it('moves around the circle of fifths weekly at circle stages, as Today always has', () => {
    for (let d = 0; d < 7; d++) expect(stageKey(2, addDays('2026-12-07', d))).toBe('C')
    expect(stageKey(2, '2026-12-14')).toBe('G')
    expect(stageKey(4, '2026-12-06')).toBe('F')
  })

  it('rotates a stage’s own keys weekly', () => {
    const weeks = [0, 1, 2, 3, -1].map((w) => stageKey(3, addDays('2026-12-07', 7 * w)))
    expect(weeks).toEqual(['A', 'E', 'G', 'A', 'G'])
    expect([0, 1, 2, 3, 4].map((w) => stageKey(5, addDays('2026-12-09', 7 * w)))).toEqual([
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
    expect(week.map((d) => capstoneDue(2, d, triedLastFriday))).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
    ])
    // Nothing played since Friday: the next session (Monday) runs it; played on Saturday, it waits for Friday.
    expect(capstoneDue(2, '2026-12-21', triedLastFriday, 4, '2026-12-17')).toBe(true)
    expect(capstoneDue(2, '2026-12-21', triedLastFriday, 4, '2026-12-19')).toBe(false)
    // Tried on Saturday: done for that week, up again the next Friday.
    const triedSaturday = [...triedLastFriday, on('2026-12-19', 'miss')]
    expect(capstoneDue(2, '2026-12-20', triedSaturday)).toBe(false)
    expect(capstoneDue(2, '2026-12-24', triedSaturday)).toBe(false)
    expect(capstoneDue(2, '2026-12-25', triedSaturday)).toBe(true)
  })

  it('counts any saved try; a first session before the capstone day does not run it', () => {
    expect(capstoneDue(2, '2026-12-16', [])).toBe(false)
    expect(capstoneDue(2, '2026-12-16', [], 4, '2026-12-10')).toBe(true)
    expect(capstoneDue(2, '2026-12-18', [on('2026-12-18', 'unsure')])).toBe(false)
  })

  it('stays passed in later weeks, and only this stage’s capstone counts', () => {
    expect(capstoneDue(2, '2026-12-25', [on('2026-12-11', 'pass')])).toBe(false)
    expect(capstoneDue(3, '2026-12-25', [on('2026-12-11', 'pass')])).toBe(true)
    expect(capstoneDue(3, '2026-12-25', [on('2026-12-25', 'miss')])).toBe(true)
  })

  it('waits for the first capstone day at least 3 days after the stage began', () => {
    const due = (date: string, began: string, lastPlayed?: string) =>
      capstoneDue(2, date, [], 4, lastPlayed, began)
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
    expect(week.map((d) => capstoneDue(2, d, triedSunday, 6))).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ])
    expect(week.map((d) => capstoneDue(2, d, triedSunday, 0)).every(Boolean)).toBe(true)
  })
})
