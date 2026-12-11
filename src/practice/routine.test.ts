import { describe, expect, it } from 'vitest'
import type { Attempt } from '../data/db'
import { addDays } from './calendar'
import { todayRoutine, yesterdayDrill, type Length } from './routine'

const minutes = (length: Length) => todayRoutine('2026-12-10', length).blocks.map((b) => [b.id, b.minutes])
const at = (exercise: string, result: Attempt['result'], ms?: number): Attempt => ({
  exercise,
  item: '',
  time: 0,
  result,
  source: 'self',
  ...(ms !== undefined && { ms }),
})

describe('todayRoutine', () => {
  it('scales the blocks to 20, 40 or 60 minutes', () => {
    expect(minutes(20)).toEqual([
      ['tune', 1],
      ['groove', 4],
      ['review', 3],
      ['ear', 4],
      ['solo', 6],
      ['reflect', 2],
    ])
    expect(minutes(40)).toEqual([
      ['tune', 1],
      ['groove', 4],
      ['review', 3],
      ['climb', 4],
      ['ear', 7],
      ['vocab', 6],
      ['solo', 10],
      ['create', 3],
      ['reflect', 2],
    ])
    for (const length of [20, 40, 60] as const)
      expect(todayRoutine('2026-12-10', length).blocks.reduce((t, b) => t + b.minutes, 0)).toBe(length)
  })

  it('keeps one key all week and moves around the circle of fifths on Monday', () => {
    for (let d = 0; d < 7; d++) expect(todayRoutine(addDays('2026-12-07', d), 20).key).toBe('C')
    expect(todayRoutine('2026-12-14', 20).key).toBe('G')
    expect(todayRoutine('2026-12-06', 20).key).toBe('F')
    expect(todayRoutine(addDays('2026-12-07', 7 * 12), 20).key).toBe('C')
    expect(todayRoutine(addDays('2026-12-07', 7 * 6), 20).key).toBe('F#')
  })

  it('changes the string set every day, on the climb block', () => {
    const sets = [0, 1, 2, 3, 4].map((d) => todayRoutine(addDays('2026-12-07', d), 40).set)
    expect(sets).toEqual(['1-2-3', '2-3-4', '3-4-5', '4-5-6', '1-2-3'])
    expect(todayRoutine('2026-12-10', 40).blocks.find((b) => b.id === 'climb')!.goal).toBe(
      'Climb C major triads on strings 4-5-6',
    )
  })

  it('solos over a 12-bar blues and 1 5 6- 4 on alternate days, with the next card each day', () => {
    const days = [0, 1, 2, 3].map((d) => todayRoutine(addDays('2026-12-07', d), 20).solo)
    expect(days.map((s) => s.chart)).toEqual(['blues', 'pop', 'blues', 'pop'])
    expect(days.map((s) => s.card)).toEqual(['thirds', 'guide', 'three', 'string'])
    expect(todayRoutine(addDays('2026-12-07', 10), 20).solo.card).toBe('thirds')
    const r = todayRoutine('2026-12-07', 20)
    expect(r.goal).toBe('Chord tones, 3rd on beat 1, over a 12-bar blues in C.')
    expect(r.blocks.find((b) => b.id === 'solo')!.goal).toBe(r.goal)
  })

  it('alternates the groove drill and rotates the ear drill by day', () => {
    const days = [0, 1, 2, 3].map((d) => todayRoutine(addDays('2026-12-07', d), 20))
    expect(days.map((r) => r.groove)).toEqual(['motion', 'gap', 'motion', 'gap'])
    expect(days.map((r) => r.ear)).toEqual(['degrees', 'intervals', 'sing', 'degrees'])
    expect(days.map((r) => r.blocks.find((b) => b.id === 'ear')!.title)).toEqual([
      'Drone degrees',
      'Intervals',
      'Sing to fret',
      'Drone degrees',
    ])
  })

  it('repeats yesterday’s drill only when it was under 80%, and never repeats one that passed', () => {
    const day = '2026-12-08' // rotation: gap, intervals
    expect(todayRoutine(day, 20, { groove: { drill: 'motion', accuracy: 0.7 } }).groove).toBe('motion')
    expect(todayRoutine(day, 20, { groove: { drill: 'motion', accuracy: 0.9 } }).groove).toBe('gap')
    expect(todayRoutine(day, 20, { ear: { drill: 'degrees', accuracy: 0.5 } }).ear).toBe('degrees')
    // A drill repeated yesterday (so the rotation would pick it again) moves on once it passes.
    expect(todayRoutine(day, 20, { groove: { drill: 'gap', accuracy: 0.85 } }).groove).toBe('motion')
    expect(todayRoutine(day, 20, { ear: { drill: 'intervals', accuracy: 0.95 } }).ear).toBe('sing')
  })
})

describe('yesterdayDrill', () => {
  it('finds the drill played most and its accuracy', () => {
    const attempts = [
      at('ear-degree-name', 'pass'),
      at('ear-degree-sing', 'miss'),
      at('ear-degree-play', 'pass'),
      at('ear-interval-name', 'pass'),
      at('notes-find', 'miss'),
    ]
    expect(yesterdayDrill(attempts, 'ear')).toEqual({ drill: 'degrees', accuracy: 2 / 3 })
    expect(yesterdayDrill(attempts, 'groove')).toBeUndefined()
  })

  it('counts an unsure groove rep as unclean only when it was timed', () => {
    const attempts = [at('rhythm-gap', 'pass', 4), at('rhythm-gap', 'unsure', 41), at('rhythm-gap', 'unsure')]
    expect(yesterdayDrill(attempts, 'groove')).toEqual({ drill: 'gap', accuracy: 0.5 })
    expect(yesterdayDrill([at('rhythm-motion', 'unsure')], 'groove')).toEqual({
      drill: 'motion',
      accuracy: 1,
    })
  })
})
