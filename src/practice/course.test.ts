import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { addDays } from './calendar'
import { courseDay, LEVEL_UNITS, UNITS, unitOf, unitStates, type UnitId } from './course'

const at = (date: string) => new Date(`${date}T12:00:00`).getTime()
const tried = (exercise: string, date: string, result: Attempt['result'] = 'pass'): Attempt => ({
  exercise,
  item: '',
  time: at(date),
  result,
  source: 'self',
})
const lesson = (id: UnitId, date: string) => tried(`lesson-${id}`, date)
const EXERCISE: Partial<Record<UnitId, string>> = {
  '1.1': 'notes-find',
  '1.2': 'triads-climb',
  '2.4': 'tech-bend',
}
/** A lesson, and the unit's drill that day and the two after it: its check is up on the fourth. */
const under = (id: UnitId, date: string, days = 3) => [
  lesson(id, date),
  ...Array.from({ length: days }, (_, d) => tried(EXERCISE[id] ?? `unit-${id}`, addDays(date, d), 'unsure')),
]
const passed = (id: UnitId, date: string) => [lesson(id, date), tried(`check-${id}`, date)]
const status = (level: 1 | 2, attempts: Attempt[], later: UnitId[] = []) =>
  Object.fromEntries(unitStates(level, attempts, later).map((s) => [s.unit.id, s.status]))

describe('the units', () => {
  it('are seven a level for levels 1 and 2, in order', () => {
    expect(LEVEL_UNITS(1).map((u) => u.id)).toEqual(['1.1', '1.2', '1.3', '1.4', '1.5', '1.6', '1.7'])
    expect(LEVEL_UNITS(2).map((u) => u.id)).toEqual(['2.1', '2.2', '2.3', '2.4', '2.5', '2.6', '2.7'])
    expect(LEVEL_UNITS(3)).toEqual([])
  })
  it('need only earlier units of their own level', () => {
    UNITS.forEach((u) =>
      u.needs.forEach((n) => {
        expect(n[0]).toBe(u.id[0])
        expect(UNITS.indexOf(unitOf(n))).toBeLessThan(UNITS.indexOf(u))
      }),
    )
  })
  it('can all be reached by passing one after another', () => {
    for (const level of [1, 2] as const) {
      let done: Attempt[] = []
      for (let k = 0; k < 7; k++) {
        const open = unitStates(level, done, []).find((s) => s.status === 'open')
        expect(open).toBeDefined()
        done = [...done, ...passed(open!.unit.id, '2026-12-01')]
      }
      expect(unitStates(level, done, []).every((s) => s.status === 'passed')).toBe(true)
    }
  })
})

describe('unitStates', () => {
  it('opens units whose needs are passed, and locks the rest', () => {
    expect(status(1, [])).toMatchObject({ '1.1': 'open', '1.2': 'locked', '1.4': 'open', '1.5': 'locked' })
    expect(status(1, passed('1.1', '2026-12-01'))).toMatchObject({ '1.1': 'passed', '1.2': 'open' })
  })
  it('a unit set aside lets the next ones open', () => {
    expect(status(1, [lesson('1.1', '2026-12-01')], ['1.1'])).toMatchObject({ '1.1': 'later', '1.2': 'open' })
  })
  it('a failed check leaves the unit open, and names the last try', () => {
    const [s] = unitStates(1, [lesson('1.1', '2026-12-01'), tried('check-1.1', '2026-12-05', 'miss')], [])
    expect(s).toMatchObject({ status: 'open', learned: '2026-12-01' })
    expect(s!.tries).toHaveLength(1)
  })
})

describe('courseDay', () => {
  const day = (date: string, attempts: Attempt[], later: UnitId[] = [], level: 1 | 2 = 1) =>
    courseDay(level, date, attempts, later)

  it('teaches a new lesson before a check that is up, and asks nothing on a check day', () => {
    // 1.1's check is up on the 4th; 1.4 is still to be taught.
    const one = under('1.1', '2026-12-01')
    expect(day('2026-12-04', one)).toMatchObject({ lesson: { unit: '1.4', kind: 'new' } })
    expect(day('2026-12-04', one).check).toBeUndefined()
    const both = [...one, lesson('1.4', '2026-12-02')]
    expect(day('2026-12-04', both).check).toBe('1.1')
    expect(day('2026-12-04', both).lesson).toBeUndefined()
  })
  it('is ready for the capstone once every unit is passed or set aside', () => {
    const rest = LEVEL_UNITS(1)
      .filter((u) => u.id !== '1.6')
      .flatMap((u) => passed(u.id, '2026-12-01'))
    expect(day('2026-12-30', rest)).toMatchObject({ ready: false, done: false })
    expect(day('2026-12-30', rest, ['1.6'])).toMatchObject({ ready: true, done: false })
  })
  it('starts with the first neck unit and the first ear unit, one lesson at a time', () => {
    const first = day('2026-12-01', [])
    expect(first.units.map((s) => s.unit.id)).toEqual(['1.1', '1.4'])
    expect(first.lesson).toEqual({ unit: '1.1', kind: 'new' })
    expect(day('2026-12-02', [lesson('1.1', '2026-12-01')]).lesson).toEqual({ unit: '1.4', kind: 'new' })
  })
  it('gives one new lesson a day', () => {
    expect(day('2026-12-01', [lesson('1.1', '2026-12-01')]).lesson).toEqual({ unit: '1.1', kind: 'recall' })
  })
  it('still teaches a new lesson on a day an old one was read again', () => {
    const again = [lesson('1.1', '2026-12-01'), lesson('1.1', '2026-12-02')]
    expect(day('2026-12-02', again).lesson).toEqual({ unit: '1.4', kind: 'new' })
  })
  it('asks about a lesson again once both are learned, taking turns', () => {
    const both = [lesson('1.1', '2026-12-01'), lesson('1.4', '2026-12-02')]
    const days = ['2026-12-02', '2026-12-03'].map((d) => day(d, both).lesson)
    expect(days.map((l) => l!.kind)).toEqual(['recall', 'recall'])
    expect(new Set(days.map((l) => l!.unit))).toEqual(new Set(['1.1', '1.4']))
  })
  it('has the check up after three days of its drill, then two days after each try, until it passes', () => {
    const learned = [...under('1.1', '2026-12-01'), ...under('1.4', '2026-12-03')]
    expect(day('2026-12-03', learned).check).toBeUndefined()
    expect(day('2026-12-04', learned).check).toBe('1.1')
    const missed = [...learned, tried('check-1.1', '2026-12-04', 'miss')]
    expect(day('2026-12-04', missed).check).toBeUndefined()
    expect(day('2026-12-05', missed).check).toBeUndefined()
    // 1.4's own first check is up on the 6th too, and has waited longer.
    expect(day('2026-12-06', missed).check).toBe('1.4')
    const ear = [...passed('1.4', '2026-12-04'), lesson('1.6', '2026-12-05')]
    expect(day('2026-12-06', [...missed, ...ear]).check).toBe('1.1')
    expect(day('2026-12-09', [...missed, tried('check-1.1', '2026-12-06')]).check).not.toBe('1.1')
  })
  it('waits for the drill’s days, not the calendar’s, but no longer than a week', () => {
    const slow = [...under('1.1', '2026-12-01', 1), lesson('1.4', '2026-12-01')]
    expect(day('2026-12-06', slow).check).toBeUndefined()
    expect(day('2026-12-08', slow).check).toBe('1.1')
    const everyOther = [lesson('1.1', '2026-12-01'), lesson('1.4', '2026-12-01')].concat(
      ['2026-12-01', '2026-12-03', '2026-12-05'].map((d) => tried('notes-find', d)),
    )
    expect(day('2026-12-05', everyOther).check).toBeUndefined()
    expect(day('2026-12-07', everyOther).check).toBe('1.1')
  })
  it('runs one check a day when two are up: the one waiting longest since its last try', () => {
    const both = [...under('1.1', '2026-12-01'), ...under('1.4', '2026-12-01')]
    expect(day('2026-12-06', both).check).toBe('1.1')
    expect(day('2026-12-07', [...both, tried('check-1.1', '2026-12-06', 'miss')]).check).toBe('1.4')
  })
  it('gives a check that ended without a grade its turn, not every day', () => {
    const both = [...under('1.1', '2026-12-01'), ...under('1.4', '2026-12-01')]
    const unsure = [...both, tried('check-1.1', '2026-12-04', 'unsure')]
    expect(day('2026-12-05', unsure).check).toBe('1.4')
  })
  it('counts from the day a unit opened when its lesson was read before that', () => {
    const drills = [0, 1, 2].map((d) => tried('triads-climb', addDays('2026-12-10', d)))
    const read = [lesson('1.2', '2026-11-01'), tried('triads-climb', '2026-11-02')]
    const early = [...read, ...passed('1.1', '2026-12-10'), lesson('1.4', '2026-12-10'), ...drills]
    const next = day('2026-12-11', early)
    expect(next.units[0]).toMatchObject({ learned: '2026-11-01', since: '2026-12-10' })
    expect(next.stuck).toBeUndefined()
    expect(day('2026-12-12', early).check).toBeUndefined()
    expect(day('2026-12-13', early).check).toBe('1.2')
    expect(day('2026-12-31', early).stuck).toBe('1.2')
  })
  it('keeps a unit under way when an earlier one opens', () => {
    const start = [...passed('2.1', '2026-12-01'), lesson('2.2', '2026-12-01'), lesson('2.4', '2026-12-02')]
    const neck = (a: Attempt[]) => day('2026-12-04', a, [], 2).units[0]!.unit.id
    expect(neck(start)).toBe('2.4')
    expect(neck([...start, tried('check-2.2', '2026-12-03')])).toBe('2.4') // 2.3 has just opened
  })
  it('asks again for a lesson skipped, after a check that is up has had its turn', () => {
    const one = under('1.1', '2026-12-01')
    const skip = (date: string) => tried('lesson-1.4', date, 'unsure')
    expect(day('2026-12-04', one).lesson).toEqual({ unit: '1.4', kind: 'new' })
    expect(day('2026-12-05', [...one, skip('2026-12-04')]).check).toBe('1.1')
    // No check is up yet: the lesson comes back the next day.
    expect(day('2026-12-03', [...one, skip('2026-12-02')]).lesson).toEqual({ unit: '1.4', kind: 'new' })
    const tryIt = [...one, skip('2026-12-04'), tried('check-1.1', '2026-12-05', 'miss')]
    expect(day('2026-12-07', tryIt).lesson).toEqual({ unit: '1.4', kind: 'new' })
  })
  it('keeps to one unit a strand, and to one when the other strand is finished or locked', () => {
    const neck = [
      ...passed('1.1', '2026-12-01'),
      ...passed('1.2', '2026-12-01'),
      ...passed('1.3', '2026-12-01'),
    ]
    expect(day('2026-12-09', neck).units.map((s) => s.unit.id)).toEqual(['1.4'])
  })
  it('offers to move on after three weeks', () => {
    const learned = [lesson('1.1', '2026-12-01')]
    expect(day('2026-12-21', learned).stuck).toBeUndefined()
    expect(day('2026-12-22', learned).stuck).toBe('1.1')
    expect(day('2026-12-22', learned, ['1.1']).stuck).toBeUndefined()
  })
  it('brings a set-aside unit back when its strand has nothing else', () => {
    const all = LEVEL_UNITS(1)
      .filter((u) => u.id !== '1.1')
      .flatMap((u) => passed(u.id, '2026-12-01'))
    const back = day('2026-12-30', [lesson('1.1', '2026-11-01'), ...all], ['1.1'])
    expect(back.units.map((s) => s.unit.id)).toEqual(['1.1'])
    expect(back.stuck).toBeUndefined()
    expect(back.done).toBe(false)
  })
  it('is done when every unit of the level is passed', () => {
    const all = LEVEL_UNITS(2).flatMap((u) => passed(u.id, '2026-12-01'))
    expect(day('2026-12-30', all, [], 2)).toMatchObject({ units: [], done: true })
  })
})
