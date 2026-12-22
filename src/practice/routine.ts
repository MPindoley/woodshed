import type { Attempt } from '../data/db'
import type { DegreeSetId } from '../theory/ear'
import { STRING_SETS, type StringSet } from '../theory/triads'
import { accuracy } from './adaptive'
import { dayNumber } from './calendar'
import { CARDS, type CardId } from './cards'
import {
  ANCHOR,
  capstoneDue,
  stageKey,
  stageOf,
  type Capstone,
  type MajorKey,
  type StageId,
} from './curriculum'
import type { Deck } from './decks'

export type Length = 20 | 40 | 60
/** `notes` (Find the note) and `box` (the pentatonic box climb) run in the re-entry check. */
export type BlockId =
  'tune' | 'groove' | 'notes' | 'review' | 'climb' | 'box' | 'ear' | 'vocab' | 'solo' | 'create' | 'reflect'

export interface Block {
  id: BlockId
  title: string
  minutes: number
  goal: string
}

/** The drills the rotating blocks choose from, and the saved exercises that belong to each. */
export const ROTATIONS = {
  groove: { motion: 'rhythm-motion', gap: 'rhythm-gap' },
  ear: { degrees: 'ear-degree', intervals: 'ear-interval', sing: 'ear-sing', call: 'ear-call' },
} as const
type Rotating = keyof typeof ROTATIONS
export type GrooveDrill = keyof (typeof ROTATIONS)['groove']
export type EarDrillId = keyof (typeof ROTATIONS)['ear']
/** The week's focus: a drill its rotation plays every day. */
export type Lean = GrooveDrill | EarDrillId

export interface Yesterday {
  drill: string
  /** 0–1. */
  accuracy: number
}
export type History = Partial<Record<Rotating, Yesterday>>

export interface Routine {
  stage: StageId
  key: MajorKey
  set: StringSet
  /** What the climb block climbs: the key's triads on the day's string set, or the day's pentatonic box. */
  climb: 'triads' | 'boxes'
  box: 1 | 2 | 3 | 4 | 5
  earSet: DegreeSetId
  /** The review decks that introduce new cards. */
  decks: Deck[]
  /** The one goal for the day: the Solo block's. */
  goal: string
  /** The Solo block: the day's chart (a PROGRESSIONS name, or 'own' = the Harmony Lab chart) and card. */
  solo: { chart: string; card: CardId }
  groove: GrooveDrill
  ear: EarDrillId
  blocks: Block[]
  /** The stage's capstone, when it is due (the Application block becomes it). */
  capstone?: Capstone
}

export interface RoutineOptions {
  /** Stage 2 by default. */
  stage?: StageId
  lean?: Lean
  /** The capstone attempts saved so far: a passed capstone is never due again. */
  attempts?: Attempt[]
  /** The capstone weekday, 0 = Monday (Friday by default). */
  capstoneDay?: number
  /** The last day played before today: a capstone day missed runs at the next session. */
  lastPlayed?: string
}

const SETS = Object.keys(STRING_SETS) as StringSet[]
const mod = (a: number, n: number) => ((a % n) + n) % n

/** Minutes per block at 20, 40 and 60 minutes (0 = left out). */
const MINUTES: Record<BlockId, [number, number, number]> = {
  tune: [1, 1, 1],
  groove: [4, 4, 7],
  notes: [0, 0, 0],
  review: [3, 3, 5],
  climb: [0, 4, 6],
  box: [0, 0, 0],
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
  call: 'Call and response',
}

/** A chart in the goal's words: 'Pop: 1 5 6- 4' → '1 5 6- 4', '12-bar blues' → 'a 12-bar blues'. */
function chartWords(chart: string) {
  if (chart === 'own') return 'your Harmony Lab chart'
  if (chart.includes('blues')) return `a ${chart.toLowerCase()}`
  return chart.replace(/^.*: /, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
}

/**
 * The day's session at a stage (stage 2 by default). The key moves once a week (stageKey); the climb's string
 * set and box, the solo chart and card, the groove drill and the ear drill rotate daily (a failing drill
 * repeats; a lean plays its drill every day). Blocks scale to the length; 20-minute days keep groove, review,
 * ear and application.
 */
export function todayRoutine(
  date: string,
  length: Length,
  history: History = {},
  opts: RoutineOptions = {},
): Routine {
  const stage = stageOf(opts.stage ?? 2)
  const day = dayNumber(date) - ANCHOR
  const key = stageKey(stage.id, date)
  const set = SETS[mod(day, SETS.length)]!
  const box = (mod(day, 5) + 1) as Routine['box']
  const solo = {
    chart: stage.charts[mod(day, stage.charts.length)]!,
    card: stage.cards[mod(day, stage.cards.length)]!,
  }
  const grooves = Object.keys(ROTATIONS.groove) as GrooveDrill[]
  const ears = Object.keys(ROTATIONS.ear) as EarDrillId[]
  const groove = grooves.find((d) => d === opts.lean) ?? rotate(grooves, day, history.groove)
  const ear = ears.find((d) => d === opts.lean) ?? rotate(ears, day, history.ear)
  const card = CARDS.find((c) => c.id === solo.card)!.title
  const goal = `${card}, over ${chartWords(solo.chart)} in ${key}.`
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
    stage.climb === 'triads'
      ? { id: 'climb', title: 'Climb the key', goal: `Climb ${key} major triads on strings ${set}` }
      : { id: 'climb', title: 'Pentatonic box', goal: `Climb pentatonic box ${box} in ${key}` },
    {
      id: 'ear',
      title: EAR_TITLES[ear],
      goal: {
        degrees: `Name, sing and play each degree of ${key} over the drone.`,
        intervals: `Name each interval, then sing and play its top note.`,
        sing: `Sing a line in ${key} and find it on the neck.`,
        call: 'Hear a phrase, sing it back, then play it back.',
      }[ear],
    },
    { id: 'vocab', title: 'Call and response', goal: 'Hear a phrase, sing it back, then play it back.' },
    { id: 'solo', title: 'Solo', goal },
    { id: 'create', title: 'Create', goal: `Record one phrase of your own over a ${key} vamp.` },
    { id: 'reflect', title: 'Reflect', goal: 'One line on how it went, and a rating.' },
  ]
  const col = [20, 40, 60].indexOf(length)
  const blocks = all.map((b) => ({ ...b, minutes: MINUTES[b.id][col]! })).filter((b) => b.minutes > 0)
  const due = capstoneDue(stage.id, date, opts.attempts ?? [], opts.capstoneDay, opts.lastPlayed)
  return {
    stage: stage.id,
    key,
    set,
    climb: stage.climb,
    box,
    earSet: stage.earSet,
    decks: [...stage.decks],
    goal,
    solo,
    groove,
    ear,
    blocks,
    ...(due && { capstone: stage.capstone }),
  }
}
