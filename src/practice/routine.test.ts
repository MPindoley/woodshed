import { describe, expect, it } from 'vitest'
import { addDays } from './calendar'
import { todayRoutine } from './routine'

describe('todayRoutine', () => {
  it('runs the groove-heavy blocks in order, 20 or 40 minutes', () => {
    const r = todayRoutine('2026-12-10', 20)
    expect(r.blocks.map((b) => [b.id, b.minutes])).toEqual([
      ['tune', 1],
      ['groove', 4],
      ['find-note', 3],
      ['climb', 3],
      ['degrees', 3],
      ['solo', 4],
      ['reflect', 2],
    ])
    const sum = (length: 20 | 40) =>
      todayRoutine('2026-12-10', length).blocks.reduce((t, b) => t + b.minutes, 0)
    expect(sum(20)).toBe(20)
    expect(sum(40)).toBe(40)
  })

  it('keeps one key all week and moves around the circle of fifths on Monday', () => {
    for (let d = 0; d < 7; d++) expect(todayRoutine(addDays('2026-12-07', d), 20).key).toBe('C')
    expect(todayRoutine('2026-12-14', 20).key).toBe('G')
    expect(todayRoutine('2026-12-06', 20).key).toBe('F')
    expect(todayRoutine(addDays('2026-12-07', 7 * 12), 20).key).toBe('C')
    expect(todayRoutine(addDays('2026-12-07', 7 * 6), 20).key).toBe('F#')
  })

  it('changes the string set every day', () => {
    const sets = [0, 1, 2, 3, 4].map((d) => todayRoutine(addDays('2026-12-07', d), 20).set)
    expect(sets).toEqual(['1-2-3', '2-3-4', '3-4-5', '4-5-6', '1-2-3'])
  })

  it('states the one goal for the day on the climb block', () => {
    const r = todayRoutine('2026-12-10', 20)
    expect(r.goal).toBe('Climb C major triads on strings 4-5-6')
    expect(r.blocks.find((b) => b.id === 'climb')!.goal).toBe(r.goal)
  })

  it('solos over a 12-bar blues and 1 5 6- 4 on alternate days, with the next card each day', () => {
    const days = [0, 1, 2, 3].map((d) => todayRoutine(addDays('2026-12-07', d), 20).solo)
    expect(days.map((s) => s.chart)).toEqual(['blues', 'pop', 'blues', 'pop'])
    expect(days.map((s) => s.card)).toEqual(['thirds', 'guide', 'three', 'string'])
    expect(todayRoutine(addDays('2026-12-07', 10), 20).solo.card).toBe('thirds')
    const r = todayRoutine('2026-12-07', 20)
    expect(r.blocks.find((b) => b.id === 'solo')!.goal).toBe(
      'Chord tones, 3rd on beat 1, over a 12-bar blues in C.',
    )
    expect(todayRoutine('2026-12-08', 20).blocks.find((b) => b.id === 'solo')!.goal).toBe(
      'Guide tones, over 1 5 6- 4 in C.',
    )
  })
})
