import type { Attempt } from '../data/db'
import type { DegreeSetId } from '../theory/ear'
import type { Lick, LickStyle, LickTechnique } from '../theory/licks'
import { MAJOR_KEYS } from '../theory/scales'
import { addDays, dayNumber, localDate, weekday } from './calendar'
import type { CardId } from './cards'
import type { Deck } from './decks'

/** SPEC's numbering; stage 1 is the re-entry check itself. */
export type StageId = 2 | 3 | 4 | 5 | 6 | 7
export type MajorKey = (typeof MAJOR_KEYS)[number]

export interface Capstone {
  stage: StageId
  /** The saved attempt's exercise; a pass opens stage + 1. */
  exercise: `capstone-${StageId}`
  title: string
  /** One plain sentence of what to play. */
  task: string
  /** What a mic pass needs, in plain words. */
  mic: string
}

export interface Stage {
  id: StageId
  name: string
  /** The weekly key rotation: around the circle of fifths, or the stage's own keys. */
  keys: 'circle' | readonly MajorKey[]
  climb: 'triads' | 'boxes'
  /** The review decks that introduce new cards (cumulative). */
  decks: readonly Deck[]
  earSet: DegreeSetId
  /** PROGRESSIONS names (theory/progressions), or 'own' = the Harmony Lab chart. */
  charts: readonly string[]
  cards: readonly CardId[]
  /** The licks the Vocabulary block draws: these styles ('all' at stage 7), up to this difficulty. */
  licks: { styles: readonly LickStyle[] | 'all'; hardest: 1 | 2 | 3 }
  /** The stage's own technique on electric days (it replaces the lick's); acoustic days take Travis picking. */
  technique?: LickTechnique
  capstone: Capstone
}

/** Week 0 of the key rotation: Monday 2026-12-07, in C. */
export const ANCHOR = dayNumber('2026-12-07')
const mod = (a: number, n: number) => ((a % n) + n) % n

const capstone = (stage: StageId, title: string, task: string, mic: string): Capstone => ({
  stage,
  exercise: `capstone-${stage}`,
  title,
  task,
  mic,
})

const CHANGES = '80% of the changes landed on a chord tone.'
const STAGE_3_DECKS: readonly Deck[] = ['fret', 'triad', 'degree', 'lick']
const STAGE_4_DECKS: readonly Deck[] = [...STAGE_3_DECKS, 'progression']
const ALL_DECKS: readonly Deck[] = [...STAGE_4_DECKS, 'seventh']

/** The curriculum (CLAUDE.md, 2026-12-20): the stage picks Today's material; every page stays open. */
export const STAGES: readonly Stage[] = [
  {
    id: 2,
    name: 'Re-map the neck',
    keys: 'circle',
    climb: 'triads',
    decks: ['fret', 'triad'],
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
    id: 3,
    name: 'Pentatonic and blues',
    keys: ['A', 'E', 'G'],
    climb: 'boxes',
    decks: STAGE_3_DECKS,
    earSet: 'blues',
    charts: ['12-bar blues', 'Slow 12-bar blues'],
    cards: ['bends', 'space', 'string', 'three'],
    licks: { styles: ['blues'], hardest: 3 },
    capstone: capstone(
      3,
      'Slow blues in A, 3 choruses',
      'Solo for 3 choruses over the slow 12-bar blues in A.',
      CHANGES,
    ),
  },
  {
    id: 4,
    name: 'Numbers and chord tones',
    keys: 'circle',
    climb: 'triads',
    decks: STAGE_4_DECKS,
    earSet: 'major',
    charts: ['Pop: 1 5 6- 4', '2- 5 1', '1 6- 2- 5'],
    cards: ['thirds', 'guide', 'enclose'],
    licks: { styles: ['blues'], hardest: 1 },
    capstone: capstone(
      4,
      'Name it, then solo over it',
      'Name a level-2 progression by ear, then solo over it with the chord tones card.',
      'The chord tones card’s check passes.',
    ),
  },
  {
    id: 5,
    name: 'Rhythm-lead hybrid',
    keys: ['E', 'A', 'D', 'G'],
    climb: 'triads',
    decks: STAGE_4_DECKS,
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
    id: 6,
    name: 'Color',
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
    name: 'Your own voice',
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

export const stageOf = (id: StageId) => STAGES.find((s) => s.id === id)!

/**
 * The stage's lick pool from a catalog, easiest first (catalog order within a difficulty). Stage 7 draws every lick,
 * the latest stage's first (Matt's own are stage 7), so it goes on from stage 6 instead of starting over.
 */
export function stageLicks(stage: StageId, catalog: readonly Lick[]) {
  const { styles, hardest } = stageOf(stage).licks
  return catalog
    .filter((l) => (styles === 'all' || styles.includes(l.style)) && l.difficulty <= hardest)
    .sort((a, b) => (styles === 'all' ? b.stage - a.stage : 0) || a.difficulty - b.difficulty)
}

/** The highest stage open: the placed one or one past the highest capstone passed (stage 2 by default). */
export function openStage(placed: StageId | null | undefined, attempts: Attempt[]): StageId {
  const passed = attempts
    .filter((a) => a.result === 'pass' && /^capstone-[2-7]$/.test(a.exercise))
    .map((a) => Number(a.exercise.slice(-1)) + 1)
  return Math.min(7, Math.max(placed ?? 2, ...passed)) as StageId
}

/** The week's key: one key a week, around the circle of fifths or through the stage's own keys. */
export function stageKey(stage: StageId, date: string): MajorKey {
  const { keys } = stageOf(stage)
  const list = keys === 'circle' ? MAJOR_KEYS : keys
  return list[mod(Math.floor((dayNumber(date) - ANCHOR) / 7), list.length)]!
}

/**
 * Whether the stage's capstone is up today: from the capstone weekday (0 = Monday; Friday by default) to the end of
 * that week, or at the first session after it (`lastPlayed`, the last day played before today, is before it), until
 * it is tried; never again once it has passed. A new stage waits for its first capstone day at least 3 days after
 * the day it began (`began`, when known).
 */
export function capstoneDue(
  stage: StageId,
  date: string,
  attempts: Attempt[],
  day = 4,
  lastPlayed?: string,
  began?: string | null,
) {
  const { exercise } = stageOf(stage).capstone
  const tries = attempts.filter((a) => a.exercise === exercise)
  if (tries.some((a) => a.result === 'pass')) return false
  const since = addDays(date, -mod(weekday(date) - day, 7))
  if (began && since < addDays(began, 3)) return false
  if (tries.some((a) => localDate(a.time) >= since)) return false
  return weekday(date) >= day || (lastPlayed !== undefined && lastPlayed < since)
}
