import type { Attempt } from '../data/db'
import { MAJOR_KEYS } from '../theory/scales'
import { STRING_SETS, type StringSet } from '../theory/triads'
import { accuracy } from './adaptive'
import { dayNumber } from './calendar'
import { CARDS, type CardId } from './cards'

export type Length = 20 | 40 | 60
export type BlockId = 'tune' | 'groove' | 'review' | 'climb' | 'ear' | 'vocab' | 'solo' | 'create' | 'reflect'

export interface Block {
  id: BlockId
  title: string
  minutes: number
  goal: string
}

/** The drills the rotating blocks choose from, and the saved exercises that belong to each. */
export const ROTATIONS = {
  groove: { motion: 'rhythm-motion', gap: 'rhythm-gap' },
  ear: { degrees: 'ear-degree', intervals: 'ear-interval', sing: 'ear-sing' },
} as const
type Rotating = keyof typeof ROTATIONS
export type GrooveDrill = keyof (typeof ROTATIONS)['groove']
export type EarDrillId = keyof (typeof ROTATIONS)['ear']

export interface Yesterday {
  drill: string
  /** 0–1. */
  accuracy: number
}
export type History = Partial<Record<Rotating, Yesterday>>

export interface Routine {
  key: (typeof MAJOR_KEYS)[number]
  set: StringSet
  /** The one goal for the day: the Solo block's. */
  goal: string
  /** The Solo block: a 12-bar blues or 1 5 6- 4 in the week's key, and the day's card. */
  solo: { chart: 'blues' | 'pop'; card: CardId }
  groove: GrooveDrill
  ear: EarDrillId
  blocks: Block[]
}

/** Week 0 of the key rotation: Monday 2026-12-07, in C. */
const ANCHOR = dayNumber('2026-12-07')
const SETS = Object.keys(STRING_SETS) as StringSet[]
const mod = (a: number, n: number) => ((a % n) + n) % n

/** Minutes per block at 20, 40 and 60 minutes (0 = left out). */
const MINUTES: Record<BlockId, [number, number, number]> = {
  tune: [1, 1, 1],
  groove: [4, 4, 7],
  review: [3, 3, 5],
  climb: [0, 4, 6],
  ear: [4, 7, 10],
  vocab: [0, 6, 9],
  solo: [6, 10, 15],
  create: [0, 3, 5],
  reflect: [2, 2, 2],
}

/** The day's pick in a rotation: yesterday's drill again only when it was under 80%, and never twice otherwise. */
function rotate<T extends string>(drills: T[], day: number, y?: Yesterday): T {
  const again = drills.find((d) => d === y?.drill)
  if (again && y!.accuracy < 0.8) return again
  const pick = drills[mod(day, drills.length)]!
  return pick === again ? drills[mod(day + 1, drills.length)]! : pick
}

/** Which drill of a rotating block was played most in these attempts, and how well. */
export function yesterdayDrill(attempts: Attempt[], block: Rotating): Yesterday | undefined {
  const mine = Object.entries(ROTATIONS[block]).map(([drill, prefix]) => ({
    drill,
    tries: attempts.filter((a) => a.exercise.startsWith(prefix)),
  }))
  const most = mine.sort((a, b) => b.tries.length - a.tries.length)[0]!
  return most.tries.length ? { drill: most.drill, accuracy: accuracy(most.tries) ?? 1 } : undefined
}

const EAR_TITLES: Record<EarDrillId, string> = {
  degrees: 'Drone degrees',
  intervals: 'Intervals',
  sing: 'Sing to fret',
}

/**
 * The day's session. The key moves around the circle of fifths once a week; the climb's string set, the solo
 * chart and card, the groove drill and the ear drill rotate daily (a failing drill repeats). Blocks scale to
 * the length; 20-minute days keep groove, review, ear and application.
 */
export function todayRoutine(date: string, length: Length, history: History = {}): Routine {
  const day = dayNumber(date) - ANCHOR
  const key = MAJOR_KEYS[mod(Math.floor(day / 7), 12)]!
  const set = SETS[mod(day, SETS.length)]!
  const solo = {
    chart: mod(day, 2) ? ('pop' as const) : ('blues' as const),
    card: CARDS[mod(day, CARDS.length)]!.id,
  }
  const groove = rotate(Object.keys(ROTATIONS.groove) as GrooveDrill[], day, history.groove)
  const ear = rotate(Object.keys(ROTATIONS.ear) as EarDrillId[], day, history.ear)
  const card = CARDS.find((c) => c.id === solo.card)!.title
  const goal = `${card}, over ${solo.chart === 'blues' ? 'a 12-bar blues' : '1 5 6- 4'} in ${key}.`
  const all: Omit<Block, 'minutes'>[] = [
    { id: 'tune', title: 'Tune', goal: 'Tune every string.' },
    groove === 'motion'
      ? {
          id: 'groove',
          title: 'Constant motion',
          goal: 'Keep the pick hand moving on 16ths. Clean 8-bar reps climb the tempo.',
        }
      : { id: 'groove', title: 'Gap click', goal: 'Keep the time through the silent bars.' },
    { id: 'review', title: 'Review', goal: 'The cards due today, then up to 8 new ones.' },
    { id: 'climb', title: 'Climb the key', goal: `Climb ${key} major triads on strings ${set}` },
    {
      id: 'ear',
      title: EAR_TITLES[ear],
      goal: {
        degrees: `Name, sing and play each degree of ${key} over the drone.`,
        intervals: `Name each interval, then sing and play its top note.`,
        sing: `Sing a line in ${key} and find it on the neck.`,
      }[ear],
    },
    { id: 'vocab', title: 'Call and response', goal: 'Hear a phrase, sing it back, then play it back.' },
    { id: 'solo', title: 'Solo', goal },
    { id: 'create', title: 'Create', goal: `Record one phrase of your own over a ${key} vamp.` },
    { id: 'reflect', title: 'Reflect', goal: 'One line on how it went, and a rating.' },
  ]
  const col = [20, 40, 60].indexOf(length)
  const blocks = all.map((b) => ({ ...b, minutes: MINUTES[b.id][col]! })).filter((b) => b.minutes > 0)
  return { key, set, goal, solo, groove, ear, blocks }
}
