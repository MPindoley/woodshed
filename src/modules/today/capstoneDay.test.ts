import { expect, it } from 'vitest'
import type { Attempt } from '../../data/db'
import { checkExercise, LEVEL_UNITS } from '../../practice/course'
import { todayRoutine } from '../../practice/routine'
import { withCapstone } from './capstoneDay'

const pass: Attempt = { exercise: 'capstone-3', item: '', time: 0, result: 'pass', source: 'self' }

/** Level 2's units, all passed: its capstone may come up. */
const units = LEVEL_UNITS(2).map((u) => ({ ...pass, exercise: checkExercise(u.id) }))

it('turns the Application block into the capstone on capstone day, with its title as the goal', () => {
  const r = withCapstone(todayRoutine('2026-12-18', 20, {}, { level: 2, attempts: units }))
  expect(r.goal).toBe('Capstone day: Slow blues in A, 3 choruses.')
  expect(r.blocks.find((b) => b.id === 'solo')).toEqual({
    id: 'solo',
    title: 'Capstone',
    minutes: 6,
    goal: 'Solo for 3 choruses over the slow 12-bar blues in A.',
  })
})

it('leaves the routine alone on other days and once the capstone has passed', () => {
  const thursday = todayRoutine('2026-12-17', 20, {}, { level: 2, attempts: units })
  expect(withCapstone(thursday)).toBe(thursday)
  const passed = todayRoutine('2026-12-18', 20, {}, { level: 2, attempts: [...units, pass] })
  expect(withCapstone(passed).blocks.find((b) => b.id === 'solo')?.title).toBe('Solo')
})
