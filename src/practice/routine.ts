import type { Attempt } from '../data/db'
import type { DegreeSetId } from '../theory/ear'
import { LICKS } from '../theory/lick-catalog'
import { lickFits, type Lick } from '../theory/licks'
import { parseBars } from '../theory/numbers'
import { PROGRESSIONS } from '../theory/progressions'
import { parallelMinor } from '../theory/scales'
import { STRING_SETS, type Inversion, type StringSet } from '../theory/triads'
import { accuracy } from './adaptive'
import { dayNumber } from './calendar'
import { CARDS, type CardId } from './cards'
import {
  ANCHOR,
  capstoneDue,
  levelKey,
  levelLicks,
  levelOf,
  type Capstone,
  type MajorKey,
  type Level,
  type LevelId,
} from './curriculum'
import { courseDay, lessonExercise, unitOf, type CourseDay, type Unit, type UnitId } from './course'
import type { Deck } from './decks'
import { learnedLicks, lickCard, lickOfTheDay, type LickStep } from './vocab'

export type Length = 20 | 40 | 60
/**
 * `lesson`, `unit` (the neck unit's drill, in the climb's place) and `read` come from the course; `notes` (Find the
 * note) and `box` (the pentatonic box climb) run in the re-entry check.
 */
export type BlockId =
  | 'tune'
  | 'lesson'
  | 'groove'
  | 'unit'
  | 'notes'
  | 'review'
  | 'climb'
  | 'box'
  | 'ear'
  | 'read'
  | 'vocab'
  | 'solo'
  | 'create'
  | 'reflect'

export interface Block {
  id: BlockId
  title: string
  minutes: number
  goal: string
  /** The course unit whose drill it runs, or its check. */
  unit?: UnitId
  check?: true
}

/** The drills the rotating blocks choose from, and the saved exercises that belong to each. */
export const ROTATIONS = {
  groove: { motion: 'rhythm-motion', gap: 'rhythm-gap' },
  ear: { degrees: 'ear-degree', intervals: 'ear-interval', sing: 'ear-sing', call: 'ear-call' },
} as const
export type GrooveDrill = keyof (typeof ROTATIONS)['groove']
export type EarDrillId = keyof (typeof ROTATIONS)['ear']
/** The week's focus: a drill its rotation plays every day. */
export type Lean = GrooveDrill | EarDrillId

export interface Yesterday {
  drill: EarDrillId
  /** 0–1. */
  accuracy: number
}
export interface History {
  ear?: Yesterday
}

export interface Routine {
  /** Days played before this one (`RoutineOptions.turn`): the units' drills take turns by it. */
  day: number
  /** What the course puts in the day, at a level whose units aren't all passed. */
  course?: CourseDay
  level: LevelId
  key: MajorKey
  set: StringSet
  /** The triad climb's inversion. */
  inversion: Inversion
  /** What the climb block climbs: the key's triads on the day's string set, or the day's pentatonic box. */
  climb: 'triads' | 'boxes'
  box: 1 | 2 | 3 | 4 | 5
  earSet: DegreeSetId
  /** The review decks that introduce new cards. */
  decks: Deck[]
  /** The one goal for the day: the Solo block's. */
  goal: string
  /**
   * The Solo block: the day's chart (a PROGRESSIONS name, or 'own' = the Harmony Lab chart) and card, and the lick of
   * the day when the card leaves it room and the chart has the chord it fits.
   */
  solo: { chart: string; card: CardId; lick?: Lick }
  groove: GrooveDrill
  ear: EarDrillId
  /** Why yesterday's ear drill comes round again, when it does. */
  again?: string
  blocks: Block[]
  /** The level's capstone, when it is due (it takes the Solo block's place). */
  capstone?: Capstone
  /** The lick of the day and its next step, on days with a Vocabulary block (Create varies it). */
  lick?: { lick: Lick; step: LickStep }
  /** Every lick learned (steps 1–3 passed), own ones included: the review's `lick` cards. */
  learned: Lick[]
}

export interface RoutineOptions {
  /** Level 1 by default. */
  level?: LevelId
  lean?: Lean
  /** The attempts saved so far, every capstone and lick step among them: a passed capstone is never due again. */
  attempts?: Attempt[]
  /** Matt's own licks: in the pool at levels 7 and 8 (ahead of the catalog's), reviewed once learned. */
  own?: readonly Lick[]
  /** The Harmony Lab chart's text, level 8's solo chart: whether it takes the lick of the day. */
  chart?: string
  /** The capstone weekday, 0 = Monday (Friday by default). */
  capstoneDay?: number
  /** The last day played before today: a capstone day missed runs at the next session. */
  lastPlayed?: string
  /** The day the level began, when known: its first capstone waits at least 3 days. */
  levelSince?: string | null
  /** The course units set aside for later. */
  later?: readonly UnitId[]
  /**
   * How many days have had a session before this one: every rotation steps by it, so a player who comes every other
   * day still meets every drill. The calendar's day without it.
   */
  turn?: number
}

const SETS = Object.keys(STRING_SETS) as StringSet[]
const mod = (a: number, n: number) => ((a % n) + n) % n

type Minutes = Partial<Record<BlockId, readonly [number, number, number]>>
/** Minutes per block at 20, 40 and 60 minutes (unset or 0 = left out), at a level whose units are still to come. */
const PLAIN: Minutes = {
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
/** The same with course units under way. At 40 minutes Reading and Create take turns. */
const COURSE: Minutes = {
  tune: [1, 1, 1],
  lesson: [2, 3, 3],
  groove: [3, 4, 6],
  unit: [4, 6, 9],
  review: [2, 3, 5],
  ear: [3, 5, 8],
  read: [0, 4, 6],
  vocab: [0, 4, 6],
  solo: [4, 8, 10],
  create: [0, 4, 4],
  reflect: [1, 2, 2],
}
/** A recall question's minutes; the rest of the lesson's go to the unit's drill. */
const RECALL = 1
const learnedUnit = (attempts: Attempt[], id: UnitId) =>
  attempts.some((a) => a.exercise === lessonExercise(id) && a.result !== 'unsure')
/** The reading units: their block runs from the day one of them is learned, and reads what the latest one taught. */
const READERS: readonly UnitId[] = ['1.5', '2.7']
const readerOf = (attempts: Attempt[]) => READERS.findLast((id) => learnedUnit(attempts, id))
/** The units that teach a solo card: it joins the Solo block's turns after its lesson. */
const TAUGHT: Partial<Record<CardId, UnitId>> = { mix: '2.3', aab: '2.5' }

/** The day's minutes a block at a course level, by where the course is. */
function courseMinutes(day: number, col: number, course: CourseDay, units: Unit[], attempts: Attempt[]) {
  const unitIn = (block: Unit['block']) => units.find((u) => u.block === block)
  const m = Object.fromEntries(Object.entries(COURSE).map(([id, by]) => [id, by[col]!])) as Record<
    BlockId,
    number
  >
  const move = (from: BlockId, to: BlockId, n = m[from]) => {
    m[from] -= n
    m[to] += n
  }
  const checkIn = course.check && unitOf(course.check).block
  // Without a unit for the neck the level's own climb keeps its time.
  m.climb = 0
  const drill = unitIn('unit') ? 'unit' : 'climb'
  if (drill === 'climb') move('unit', 'climb')
  if (course.check) move('lesson', checkIn!)
  else if (course.lesson?.kind !== 'new') move('lesson', drill, m.lesson - (course.lesson ? RECALL : 0))
  // The ear check asks 33 things: a short day gives it Review's minutes too.
  if (col === 0 && course.check === '1.6') move('review', 'ear')
  const reads = !!unitIn('read') || !!readerOf(attempts)
  // Reading and Create (Ear, at 20 minutes) take turns by day; a reading check has its day whatever the turn.
  const turn = checkIn === 'read' || mod(day, 2) === 0
  if (col === 0 && unitIn('read') && turn) move('ear', 'read')
  if (col === 1) m[reads && turn ? 'create' : 'read'] = 0
  if (col === 2 && !reads) move('read', 'solo')
  return m
}

/** The day's ear drill: yesterday's again only when it was under 80%, and never twice otherwise. */
function rotateEar(drills: EarDrillId[], day: number, y?: Yesterday): EarDrillId {
  if (y && y.accuracy < 0.8) return y.drill
  const pick = drills[mod(day, drills.length)]!
  return pick === y?.drill ? drills[mod(day + 1, drills.length)]! : pick
}

/** The ear drill played most in these attempts, and its graded answers' accuracy (an unsure one never fails). */
export function yesterdayDrill(attempts: Attempt[]): Yesterday | undefined {
  const mine = Object.entries(ROTATIONS.ear).map(([drill, prefix]) => ({
    drill: drill as EarDrillId,
    tries: attempts.filter((a) => a.exercise.startsWith(prefix)),
  }))
  const most = mine.sort((a, b) => b.tries.length - a.tries.length)[0]!
  if (!most.tries.length) return undefined
  return { drill: most.drill, accuracy: accuracy(most.tries.filter((a) => a.result !== 'unsure')) ?? 1 }
}

const earBlock = (ear: EarDrillId, key: MajorKey): Pick<Block, 'title' | 'goal'> =>
  ({
    degrees: { title: 'Drone degrees', goal: `Name, sing and play each degree of ${key} over the drone.` },
    intervals: { title: 'Intervals', goal: 'Name each interval, then sing and play the second note.' },
    sing: { title: 'Sing to fret', goal: `Sing a line in ${key} and find it on the neck.` },
    call: { title: 'Call and response', goal: 'Hear a phrase, sing it back, then play it back.' },
  })[ear]

/**
 * The routine for a session whose mic is off: only the mic can grade Sing to fret and Call and response, so the Ear
 * block runs a drill the player can grade instead.
 */
export function withoutMic(r: Routine): Routine {
  const swap: Partial<Record<EarDrillId, EarDrillId>> = { sing: 'degrees', call: 'intervals' }
  const ear = swap[r.ear]
  if (!ear) return r
  return {
    ...r,
    ear,
    blocks: r.blocks.map((b) => (b.id === 'ear' && !b.unit ? { ...b, ...earBlock(ear, r.key) } : b)),
  }
}

const INVERSIONS = ['root position', '1st inversion', '2nd inversion'] as const
export const climbGoal = (key: string, set: StringSet, inversion: Inversion) =>
  `Climb ${key} major triads on strings ${set}, ${INVERSIONS[inversion]}`

/** The box climb is the minor pentatonic on the key's tonic (BoxDrill). */
export const boxClimb = (key: string, box: number) => ({
  title: 'Minor pentatonic box',
  goal: `Climb ${parallelMinor(key)} minor pentatonic, box ${box}`,
})

const LICK_GOALS: Record<LickStep, string> = {
  slow: 'at half speed, note for note',
  positions: 'in three positions',
  keys: 'in three keys',
  solo: 'in a solo',
  variation: 'as a variation of your own',
}

/** A chart in the goal's words: 'Pop: 1 5 6- 4' → '1 5 6- 4', '12-bar blues' → 'a 12-bar blues'. */
function chartWords(chart: string) {
  if (chart === 'own') return 'your Harmony Lab chart'
  if (chart.includes('blues')) return `a ${chart.toLowerCase()}`
  return chart.replace(/^.*: /, '').replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
}

/** Whether a chart (its name, or Matt's own text) has the chord a lick fits; a chart that doesn't read has none. */
function takes(chart: string, lick: Lick, own = '') {
  try {
    return lickFits(lick, parseBars(PROGRESSIONS.find((p) => p.name === chart)?.text ?? own))
  } catch {
    return false
  }
}

/**
 * The Solo block: the level's card steps every day and its chart moves on once the cards have gone round, so every
 * card meets every chart. The lick of the day joins in only on a card that leaves the notes free, over a chart with
 * the chord it fits. Every other time through the charts, those cards take their chart by the lick: the level's own,
 * else one from the library.
 */
function soloOf(
  { charts }: Level,
  cards: readonly CardId[],
  day: number,
  lick?: Lick,
  own?: string,
): Routine['solo'] {
  const card = cards[mod(day, cards.length)]!
  const round = Math.floor(day / cards.length)
  const chart = charts[mod(round, charts.length)]!
  if (!lick || !CARDS.find((c) => c.id === card)!.lick) return { chart, card }
  if (takes(chart, lick, own)) return { chart, card, lick }
  if (mod(Math.floor(round / charts.length), 2) === 0) return { chart, card }
  const other = [...charts, ...PROGRESSIONS.map((p) => p.name)].find((c) => takes(c, lick, own))
  return other ? { chart: other, card, lick } : { chart, card }
}

/** The Lesson block in words: the new lesson's title, or the one asked about again. */
function lessonGoal({ lesson }: CourseDay) {
  if (!lesson) return ''
  const { title } = unitOf(lesson.unit)
  return lesson.kind === 'new'
    ? `${title}: a few short cards, then a question.`
    : `One question about ${title}.`
}

/**
 * The day's session at a level (level 1 by default). The key moves once a week (levelKey); the climb's string set and
 * box, the solo card, the groove drill and the ear drill rotate by the days played (a failing ear drill repeats; a lean plays its
 * drill every day). While the level has course units to pass, the
 * lesson comes first and each unit's drill (or its check) takes its block; the capstone waits for them.
 */
export function todayRoutine(
  date: string,
  length: Length,
  history: History = {},
  opts: RoutineOptions = {},
): Routine {
  const level = levelOf(opts.level ?? 1)
  const day = opts.turn ?? dayNumber(date) - ANCHOR
  const key = levelKey(level.id, date)
  const set = SETS[mod(day, SETS.length)]!
  const inversion = mod(day, 3) as Inversion
  const box = (mod(day, 5) + 1) as Routine['box']
  const grooves = Object.keys(ROTATIONS.groove) as GrooveDrill[]
  const ears = Object.keys(ROTATIONS.ear) as EarDrillId[]
  const groove = grooves.find((d) => d === opts.lean) ?? grooves[mod(day, grooves.length)]!
  const leant = ears.find((d) => d === opts.lean)
  const ear = leant ?? rotateEar(ears, day, history.ear)
  // Under 80%, so never rounded up to it.
  const score = !leant && ear === history.ear?.drill && Math.min(79, Math.round(100 * history.ear.accuracy))
  const col = [20, 40, 60].indexOf(length)
  const own = opts.own ?? []
  const attempts = opts.attempts ?? []
  const course = courseDay(level.id, date, attempts, opts.later ?? [], opts.turn)
  const pool = levelLicks(level.id, level.id >= 7 ? [...own, ...LICKS] : LICKS)
  // 20-minute days have no Vocabulary block, and no lick anywhere.
  const lick = col > 0 ? lickOfTheDay(pool, attempts) : undefined
  const named = lick && `“${lick.lick.title}”`
  const known = level.cards.filter((c) => !TAUGHT[c] || learnedUnit(attempts, TAUGHT[c]))
  const solo = soloOf(level, known, day, lick?.lick, opts.chart)
  const card = CARDS.find((c) => c.id === solo.card)!.title
  const goal = `${card}, over ${chartWords(solo.chart)} in ${key}${solo.lick ? `, and work in ${named}` : ''}.`
  const cards = new Set(learnedLicks([...LICKS, ...own], attempts))
  const all: Omit<Block, 'minutes'>[] = [
    { id: 'tune', title: 'Tune', goal: 'Tune every string.' },
    { id: 'lesson', title: 'Lesson', goal: lessonGoal(course) },
    groove === 'motion'
      ? {
          id: 'groove',
          title: 'Constant motion',
          goal: 'Keep the pick hand moving on 16ths. Clean 8-bar reps climb the tempo.',
        }
      : { id: 'groove', title: 'Gap click', goal: 'Keep the time through the silent bars.' },
    { id: 'unit', title: '', goal: '' },
    { id: 'review', title: 'Review', goal: 'The cards due today, then up to 8 new ones.' },
    level.climb === 'triads'
      ? { id: 'climb', title: 'Climb the key', goal: climbGoal(key, set, inversion) }
      : { id: 'climb', ...boxClimb(key, box) },
    { id: 'ear', ...earBlock(ear, key) },
    { id: 'read', title: 'Reading', goal: 'Four new bars at a time.' },
    {
      id: 'vocab',
      title: 'Lick of the day',
      goal: lick ? `Technique first, then ${named} ${LICK_GOALS[lick.step]}.` : '',
    },
    { id: 'solo', title: 'Solo', goal },
    {
      id: 'create',
      title: 'Create',
      goal: named
        ? `Record a variation of ${named} over the chord it fits.`
        : `Record one phrase of your own over a one-chord vamp in ${key}.`,
    },
    { id: 'reflect', title: 'Reflect', goal: 'One line on how it went, and a rating.' },
  ]
  // A unit's drill waits for its lesson: of two that open on one day, the second keeps the block's usual drill.
  const units = course.units.filter((s) => s.learned || s.unit.id === course.lesson?.unit).map((s) => s.unit)
  const minutes = course.units.length ? courseMinutes(day, col, course, units, attempts) : undefined
  const blocks = all
    .map((b) => ({ ...b, minutes: minutes ? minutes[b.id] : (PLAIN[b.id]?.[col] ?? 0) }))
    .filter((b) => b.minutes > 0)
    .map((b) => {
      const unit = units.find((u) => u.block === b.id)
      // With its unit passed, the reading goes on.
      if (!unit) return b.id === 'read' ? { ...b, unit: readerOf(attempts) } : b
      const words =
        unit.id === course.check
          ? { title: `Check: ${unit.title}`, goal: unit.check.task, check: true as const }
          : { title: unit.title, goal: unit.drill }
      return { ...b, ...words, unit: unit.id }
    })
  const mine = blocks.find((b) => b.check)
  const due =
    course.ready && capstoneDue(level.id, date, attempts, opts.capstoneDay, opts.lastPlayed, opts.levelSince)
  const earned = score !== false && blocks.some((b) => b.id === 'ear' && !b.unit)
  return {
    day,
    ...(course.units.length && { course }),
    level: level.id,
    key,
    set,
    inversion,
    climb: level.climb,
    box,
    earSet: level.earSet,
    decks: [...level.decks],
    goal: mine
      ? `${mine.title}. ${mine.goal}`
      : course.lesson?.kind === 'new'
        ? `New lesson: ${unitOf(course.lesson.unit).title}.`
        : goal,
    solo,
    groove,
    ear,
    ...(earned && { again: `${earBlock(ear, key).title} again: ${score}% yesterday.` }),
    blocks,
    ...(due && { capstone: level.capstone }),
    ...(lick && { lick }),
    learned: [...LICKS, ...own].filter((l) => cards.has(lickCard(l.id))),
  }
}
