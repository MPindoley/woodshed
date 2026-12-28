import { describe, expect, it } from 'vitest'
import type { Attempt } from '../../data/db'
import { attempt, at } from '../../practice/progress.fixture'
import { todayRoutine, type Length } from '../../practice/routine'
import type { LevelId } from '../../practice/curriculum'
import { courseLine } from './courseLine'

const did = (exercise: string, date: string) => attempt(exercise, { time: at(date) })
const line = (date: string, attempts: Attempt[], length: Length = 40, level: LevelId = 1) =>
  courseLine(todayRoutine(date, length, {}, { level, attempts }))

describe('courseLine', () => {
  it('names what the session does for each unit under way', () => {
    expect(line('2026-12-28', [])).toBe('1.1 Every note: new lesson and drill') // 1.4 waits for its lesson
    const first = [did('lesson-1.1', '2026-12-28')]
    expect(line('2026-12-29', first)).toBe('1.1 Every note: drill · 1.4 Time: new lesson and drill')
  })
  it('names the check on its day, and one question on a day without a new lesson', () => {
    const drills = ['2026-12-28', '2026-12-29', '2026-12-30'].map((d) => did('notes-find', d))
    const learned = [did('lesson-1.1', '2026-12-28'), did('lesson-1.4', '2026-12-29'), ...drills]
    // The 30th asks about one of the two; by the 31st 1.1's drill has had its three days.
    expect(line('2026-12-30', learned)).toMatch(/one question/)
    expect(line('2026-12-31', learned)).toBe('1.1 Every note: check · 1.4 Time: drill')
  })
  it('leaves out a unit the day has no block for, and says nothing without units', () => {
    const passed = (id: string) => [did(`lesson-${id}`, '2026-12-08'), did(`check-${id}`, '2026-12-12')]
    const reading = [...passed('1.1'), ...passed('1.2'), ...passed('1.4'), did('lesson-1.3', '2026-12-28')]
    // Reading and Create take turns at 40 minutes: 1.5 has its new lesson either way, its block every other day.
    const days = ['2026-12-29', '2026-12-30'].map((d) => line(d, reading))
    expect(days.filter((l) => l?.endsWith('1.5 Reading in first position: new lesson'))).toHaveLength(1)
    expect(days.filter((l) => l?.endsWith('new lesson and drill'))).toHaveLength(1)
    expect(line('2026-12-28', [], 40, 3)).toBeNull()
  })
})
