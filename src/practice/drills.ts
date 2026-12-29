// Saved exercises in words, for the journal, Progress and the weekly review.
import { TECH } from '../modules/technique/drills'
import { LICKS } from '../theory/lick-catalog'
import { PIECES } from '../theory/pieces'
import { CARDS } from './cards'
import { COMPING } from './comping'
import { UNITS } from './course'
import { LEVELS } from './curriculum'
import { parseLickExercise, type LickStep, type TechniqueId } from './vocab'

/** Saved-exercise prefixes and their drill names, the most specific first. */
const NAMES: readonly (readonly [string, string])[] = [
  ['ear-sing-play', 'Sing to fret'],
  ['rhythm-motion', 'Constant motion'],
  ['rhythm-gap', 'Gap click'],
  ['notes-find', 'Find the note'],
  ['triads-climb', 'Climb the key'],
  ['triads-find', 'Find triads'],
  ['triads-progression', 'Triad progressions'],
  ['scales-box', 'Pentatonic box'],
  ['review-formula', 'Chord formulas'],
  ['review-progression', 'Progression cards'],
  ['review-degree', 'Degree cards'],
  ['review-signature', 'Key signatures'],
  ['ear-degree', 'Drone degrees'],
  ['ear-interval', 'Intervals'],
  ['ear-quality', 'Triad qualities'],
  ['ear-call', 'Call and response'],
  ['ear-progression', 'Progressions by ear'],
  ['review-lick', 'Lick cards'],
  ['create', 'Create'],
]
const STEPS: Record<string, string> = { name: 'named', sing: 'sung', play: 'played' }
const LICK_STEPS: Record<LickStep, string> = {
  slow: 'slow',
  positions: 'three positions',
  keys: 'three keys',
  solo: 'in a solo',
  variation: 'a variation',
}
/** Matt's own licks live in Dexie, out of reach here. */
const lickTitle = (id: string) =>
  LICKS.find((l) => l.id === id)?.title ?? (id.startsWith('own-') ? 'your own lick' : id)

/** What a comped song's try or take starts with: its title, its bars, its tempo. */
const COMPED = /^(.+), (?:the whole song|bars? [\d–]+), at \d+ bpm/

/**
 * A saved exercise in words: 'ear-degree-sing' → 'Drone degrees, sung', 'solo-space' → 'Solo: Space',
 * 'lick-<id>-keys' → 'Lick: <title>, three keys', 'tech-bend' → 'Technique: Bends', 'check-1.1' → 'Check: Every note',
 * 'unit-1.3' (a unit's own drill) → the unit's title and 'comp-<song id>' → 'Comping: <the song's title>'.
 * His own songs' titles live in Dexie, out of reach here, like his licks': `said` is a try's item or a take's summary,
 * which names it.
 */
export function drillName(exercise: string, said = '') {
  const card = CARDS.find((c) => `solo-${c.id}` === exercise)
  if (card) return `Solo: ${card.title}`
  const comp = COMPING.find((p) => `rhythm-comp-${p.id}` === exercise)
  if (comp) return `Comping: ${comp.title}`
  const song = /^comp-(.+)$/.exec(exercise)?.[1]
  if (song)
    return `Comping: ${PIECES.find((p) => p.id === song)?.title ?? COMPED.exec(said)?.[1] ?? 'your song'}`
  const lick = parseLickExercise(exercise)
  if (lick) return `Lick: ${lickTitle(lick.id)}, ${LICK_STEPS[lick.step]}`
  // Burst reps (`lick-<id>-burst`, the tempo ladder after step 1), and a lick's own prefix in the weekly review.
  const [, id, burst] = /^lick-(.+)-(burst)?$/.exec(exercise) ?? []
  if (id) return `Lick: ${lickTitle(id)}${burst ? ', burst' : ''}`
  const tech = /^tech-(.+)$/.exec(exercise)?.[1]
  if (tech && Object.hasOwn(TECH, tech)) return `Technique: ${TECH[tech as TechniqueId].title}`
  const [, kind, unit] = /^(lesson|check|unit)-(.+)$/.exec(exercise) ?? []
  const title = UNITS.find((u) => u.id === unit)?.title
  if (title) return { lesson: `Lesson: ${title}`, check: `Check: ${title}` }[kind!] ?? title
  const capstone = LEVELS.find((l) => l.capstone?.exercise === exercise)?.capstone
  if (capstone) return `Capstone: ${capstone.title}`
  const [prefix, name] = NAMES.find(([p]) => exercise.startsWith(p)) ?? [exercise, exercise]
  const step = STEPS[exercise.slice(prefix.length + 1)]
  return step ? `${name}, ${step}` : name
}
