import type { Attempt } from '../data/db'
import type { DegreeSetId } from '../theory/ear'
import type { Lick, LickStyle, LickTechnique } from '../theory/licks'
import { MAJOR_KEYS } from '../theory/scales'
import { addDays, dayNumber, localDate, weekday } from './calendar'
import type { CardId } from './cards'
import type { Deck } from './decks'

/** The course's eight levels (CLAUDE.md, Phase 8). The re-entry check places Matt in 1, 2 or 3. */
export type LevelId = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8
export type MajorKey = (typeof MAJOR_KEYS)[number]

/** The capstones keep the numbers they were first saved under (Phase 6.6's stages 2 to 7). */
export type CapstoneId = 2 | 3 | 4 | 5 | 6 | 7

export interface Capstone {
  id: CapstoneId
  /** The saved attempt's exercise; a pass opens the next level. */
  exercise: `capstone-${CapstoneId}`
  title: string
  /** One plain sentence of what to play. */
  task: string
  /** What a mic pass needs, in plain words. */
  mic: string
}

export interface Level {
  id: LevelId
  name: string
  /** What the level is for, after "At the end you can". */
  can: string
  /** The weekly key rotation: around the circle of fifths, or the level's own keys. */
  keys: 'circle' | readonly MajorKey[]
  climb: 'triads' | 'boxes'
  /** The review decks that introduce new cards (cumulative). */
  decks: readonly Deck[]
  earSet: DegreeSetId
  /** PROGRESSIONS names (theory/progressions), or 'own' = the Harmony Lab chart. */
  charts: readonly string[]
  cards: readonly CardId[]
  /** The licks the Vocabulary block draws: these styles ('all' at levels 7 and 8), up to this difficulty. */
  licks: { styles: readonly LickStyle[] | 'all'; hardest: 1 | 2 | 3 }
  /** The level's own technique on electric days (it replaces the lick's); acoustic days take Travis picking. */
  technique?: LickTechnique
  /** Levels 5 and 7 get theirs with their units. */
  capstone?: Capstone
}

/** Week 0 of the key rotation: Monday 2026-12-07, in C. */
export const ANCHOR = dayNumber('2026-12-07')
const mod = (a: number, n: number) => ((a % n) + n) % n

const capstone = (id: CapstoneId, title: string, task: string, mic: string): Capstone => ({
  id,
  exercise: `capstone-${id}`,
  title,
  task,
  mic,
})

const CHANGES = '80% of the changes landed on a chord tone.'
const DEGREE_DECKS: readonly Deck[] = ['fret', 'triad', 'signature', 'degree', 'lick']
const PROGRESSION_DECKS: readonly Deck[] = [...DEGREE_DECKS, 'progression']
const ALL_DECKS: readonly Deck[] = [...PROGRESSION_DECKS, 'seventh']

/** The curriculum: the level picks Today's material (its units, where it has them: course.ts); every page stays open. */
export const LEVELS: readonly Level[] = [
  {
    id: 1,
    name: 'The neck again',
    can: 'find any note, play any triad and major scale in time, and read an easy line',
    keys: 'circle',
    climb: 'triads',
    decks: ['fret', 'triad', 'signature'],
    earSet: 'chordTones',
    charts: ['Three chords: 1 4 5 1', 'Pop: 1 5 6- 4'],
    cards: ['thirds', 'three'],
    licks: { styles: ['blues'], hardest: 1 },
    capstone: capstone(
      2,
      'G C D G voice-led at 80 bpm',
      'Play G C D G voice-led on each of the 4 string sets, one chord per bar, with a click at 80 bpm (16 bars).',
      'Every chord heard.',
    ),
  },
  {
    id: 2,
    name: 'Blues language',
    can: 'solo and play rhythm for three choruses, mixing minor and major on purpose',
    keys: ['A', 'E', 'G'],
    climb: 'boxes',
    decks: DEGREE_DECKS,
    earSet: 'blues',
    charts: ['12-bar blues', 'Slow 12-bar blues'],
    cards: ['bends', 'space', 'string', 'three', 'mix', 'aab'],
    licks: { styles: ['blues'], hardest: 3 },
    capstone: capstone(
      3,
      'Slow blues in A, 3 choruses',
      'Solo for 3 choruses over the slow 12-bar blues in A.',
      CHANGES,
    ),
  },
  {
    id: 3,
    name: 'Numbers and chord tones',
    can: 'hear, name, write and solo through any progression in one key',
    keys: 'circle',
    climb: 'triads',
    decks: PROGRESSION_DECKS,
    earSet: 'major',
    charts: ['Pop: 1 5 6- 4', '2- 5 1', '1 6- 2- 5'],
    cards: ['thirds', 'guide', 'enclose'],
    licks: { styles: ['blues'], hardest: 1 },
    capstone: capstone(
      4,
      'Name it, then solo over it',
      'Name a four-bar progression by ear, then solo over it with the chord tones card.',
      'The chord tones card’s check passes.',
    ),
  },
  {
    id: 4,
    name: 'The rhythm chair',
    can: 'hold a funk, pop, R&B or 6/8 part for minutes and fill between phrases',
    keys: ['E', 'A', 'D', 'G'],
    climb: 'triads',
    decks: PROGRESSION_DECKS,
    earSet: 'major',
    charts: ['Funk vamp: 1-7 47', '1 6- 2- 5'],
    cards: ['rhythm', 'dynamics', 'space'],
    licks: { styles: ['funk', 'country', 'mayer'], hardest: 3 },
    technique: 'double-stop',
    capstone: capstone(
      5,
      '16 bars of 6/8 comping',
      'Comp for 16 bars over the 6/8 ballad.',
      '80% of the strums within ±30 ms (after calibration).',
    ),
  },
  {
    id: 5,
    name: 'Seventh chords, R&B and neo-soul',
    can: 'play rhythm and solo over 2-5-1s and extended chords in all 12 keys',
    keys: 'circle',
    climb: 'boxes',
    decks: ALL_DECKS,
    earSet: 'chromatic',
    charts: ['Neo-soul: 4maj7 3-7 2-7 1maj7', '2- 5 1', '1 6- 2- 5'],
    cards: ['guide', 'enclose', 'motif'],
    licks: { styles: ['neo-soul'], hardest: 3 },
  },
  {
    id: 6,
    name: 'Outside the key',
    can: 'explain and play borrowed chords, secondary dominants, minor harmony and key changes',
    keys: 'circle',
    climb: 'boxes',
    decks: ALL_DECKS,
    earSet: 'chromatic',
    charts: ['Borrowed 4-', 'Borrowed b6 b7', 'Secondary dominants', 'Mixolydian: 1 b7 4'],
    cards: ['motif', 'enclose', 'guide'],
    licks: { styles: ['neo-soul'], hardest: 3 },
    capstone: capstone(
      6,
      'Your solo over the borrowed minor 4',
      'Play an original 16-bar solo over the borrowed minor 4 progression: 1, 4, minor 4, 1.',
      CHANGES,
    ),
  },
  {
    id: 7,
    name: 'Jazz tools',
    can: 'play a blues, a minor blues and a 32-bar form with bebop and altered lines',
    keys: 'circle',
    climb: 'triads',
    decks: ALL_DECKS,
    earSet: 'chromatic',
    charts: ['2- 5 1', '1 6- 2- 5', 'Secondary dominants'],
    cards: ['guide', 'enclose', 'motif'],
    licks: { styles: 'all', hardest: 3 },
  },
  {
    id: 8,
    name: 'Professional',
    can: 'sight-read a gig chart, cover ten grooves, and write, record and perform a set',
    keys: 'circle',
    climb: 'triads',
    decks: ALL_DECKS,
    earSet: 'chromatic',
    charts: ['own'],
    cards: ['motif', 'space'],
    licks: { styles: 'all', hardest: 3 },
    capstone: capstone(
      7,
      'A piece of your own',
      'Record an original piece of 16 bars or more over your own Harmony Lab chart.',
      'No mic pass: your own grade after listening back.',
    ),
  },
]

/** The level a stage of Phase 6.6 (2 to 7) became, for what was saved under it. */
export const levelOfStage = (stage: number) =>
  (stage >= 7 ? 8 : stage === 6 ? 6 : Math.max(1, stage - 1)) as LevelId

export const levelOf = (id: LevelId) => LEVELS.find((s) => s.id === id)!

/**
 * The level's lick pool from a catalog, easiest first (catalog order within a difficulty). Levels 7 and 8 draw every
 * lick, the latest level's first (Matt's own are level 8), so they go on from level 6 instead of starting over.
 */
export function levelLicks(level: LevelId, catalog: readonly Lick[]) {
  const { styles, hardest } = levelOf(level).licks
  return catalog
    .filter((l) => (styles === 'all' || styles.includes(l.style)) && l.difficulty <= hardest)
    .sort((a, b) => (styles === 'all' ? b.level - a.level : 0) || a.difficulty - b.difficulty)
}

/** The highest level open: the placed one, or the one after the highest whose capstone has passed (1 by default). */
export function openLevel(placed: LevelId | null | undefined, attempts: Attempt[]): LevelId {
  const passed = LEVELS.filter(({ capstone: c }) =>
    attempts.some((a) => a.result === 'pass' && a.exercise === c?.exercise),
  ).map((l) => l.id + 1)
  return Math.min(8, Math.max(placed ?? 1, ...passed)) as LevelId
}

/** The week's key: one key a week, around the circle of fifths or through the level's own keys. */
export function levelKey(level: LevelId, date: string): MajorKey {
  const { keys } = levelOf(level)
  const list = keys === 'circle' ? MAJOR_KEYS : keys
  return list[mod(Math.floor((dayNumber(date) - ANCHOR) / 7), list.length)]!
}

/**
 * Whether the level's capstone is up today: from the capstone weekday (0 = Monday; Friday by default) to the end of
 * that week, or at the first session after it (`lastPlayed`, the last day played before today, is before it), until
 * it is tried; never again once it has passed. A new level waits for its first capstone day at least 3 days after
 * the day it began (`began`, when known).
 */
export function capstoneDue(
  level: LevelId,
  date: string,
  attempts: Attempt[],
  day = 4,
  lastPlayed?: string,
  began?: string | null,
) {
  const exercise = levelOf(level).capstone?.exercise
  if (!exercise) return false
  const tries = attempts.filter((a) => a.exercise === exercise)
  if (tries.some((a) => a.result === 'pass')) return false
  const since = addDays(date, -mod(weekday(date) - day, 7))
  if (began && since < addDays(began, 3)) return false
  if (tries.some((a) => localDate(a.time) >= since)) return false
  return weekday(date) >= day || (lastPlayed !== undefined && lastPlayed < since)
}
