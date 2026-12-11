import { MAJOR_KEYS } from '../theory/scales'
import { STRING_SETS, type StringSet } from '../theory/triads'
import { dayNumber } from './calendar'

export type BlockId = 'tune' | 'groove' | 'find-note' | 'climb' | 'degrees' | 'reflect'

export interface Block {
  id: BlockId
  title: string
  minutes: number
  goal: string
}

export interface Routine {
  key: (typeof MAJOR_KEYS)[number]
  set: StringSet
  /** The one goal for the day. */
  goal: string
  blocks: Block[]
}

/** Week 0 of the key rotation: Monday 2026-12-07, in C. */
const ANCHOR = dayNumber('2026-12-07')
const SETS = Object.keys(STRING_SETS) as StringSet[]
const mod = (a: number, n: number) => ((a % n) + n) % n

/**
 * Today v0: a fixed groove-heavy routine. The key moves around the circle of fifths once a week; the Climb
 * block's string set changes daily. The 40-minute session doubles every block.
 */
export function todayRoutine(date: string, length: 20 | 40): Routine {
  const day = dayNumber(date) - ANCHOR
  const key = MAJOR_KEYS[mod(Math.floor(day / 7), 12)]!
  const set = SETS[mod(day, SETS.length)]!
  const goal = `Climb ${key} major triads on strings ${set}`
  const k = length / 20
  const blocks: Block[] = [
    { id: 'tune', title: 'Tune', minutes: 1, goal: 'Tune every string.' },
    {
      id: 'groove',
      title: 'Constant motion',
      minutes: 5,
      goal: 'Keep the pick hand moving on 16ths at a tempo you can hold.',
    },
    { id: 'find-note', title: 'Find the note', minutes: 4, goal: 'Find each note on its string, under 2 s.' },
    { id: 'climb', title: 'Climb the key', minutes: 4, goal },
    {
      id: 'degrees',
      title: 'Drone degrees',
      minutes: 4,
      goal: `Name, sing and play each degree of ${key} over the drone.`,
    },
    { id: 'reflect', title: 'Reflect', minutes: 2, goal: 'One line on how it went, and a rating.' },
  ]
  return { key, set, goal, blocks: blocks.map((b) => ({ ...b, minutes: b.minutes * k })) }
}
