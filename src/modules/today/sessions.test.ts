import { expect, it } from 'vitest'
import type { PracticeSession } from '../../data/db'
import { todayRoutine } from '../../practice/routine'
import { pickUp, unfinished } from './sessions'

const TODAY = '2026-12-22'
const { blocks } = todayRoutine(TODAY, 20, {}, { level: 3 })
const row = (started: number, extra: Partial<PracticeSession> = {}): PracticeSession => ({
  id: started,
  date: TODAY,
  started,
  length: 20,
  blocks: [{ id: 'tune', seconds: 60 }],
  ...extra,
})

it('offers only the latest session of today, and only while its row still names a block', () => {
  const cut = row(2, { at: 'groove' })
  expect(unfinished([row(1), cut], TODAY)).toBe(cut)
  // Ended since, by a newer session.
  expect(unfinished([cut, row(3)], TODAY)).toBeUndefined()
  expect(unfinished([cut], '2026-12-23')).toBeUndefined()
  expect(unfinished([], TODAY)).toBeUndefined()
})

it('picks a session up in its block, with the time that block already ran', () => {
  const played = [
    { id: 'tune', seconds: 60 },
    { id: 'groove', seconds: 240 },
  ]
  const paused = row(1, { at: 'review', blocks: [...played, { id: 'review', seconds: 70 }] })
  expect(pickUp(blocks, paused)).toEqual({ i: 2, banked: 70, played })
  // Cut off without a word: the block starts over.
  expect(pickUp(blocks, { ...paused, blocks: played })).toEqual({ i: 2, banked: 0, played })
  expect(pickUp(blocks)).toEqual({ i: 0, banked: 0, played: [] })
})
