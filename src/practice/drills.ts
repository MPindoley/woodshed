// Saved exercises in words, for the journal, Progress and the weekly review.
import { CARDS } from './cards'
import { COMPING } from './comping'
import { stageOf, type StageId } from './curriculum'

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
  ['ear-degree', 'Drone degrees'],
  ['ear-interval', 'Intervals'],
  ['ear-call', 'Call and response'],
  ['ear-progression', 'Progressions by ear'],
  ['create', 'Create'],
]
const STEPS: Record<string, string> = { name: 'named', sing: 'sung', play: 'played' }

/** A saved exercise in words: 'ear-degree-sing' → 'Drone degrees, sung', 'solo-space' → 'Solo: Space'. */
export function drillName(exercise: string) {
  const card = CARDS.find((c) => `solo-${c.id}` === exercise)
  if (card) return `Solo: ${card.title}`
  const comp = COMPING.find((p) => `rhythm-comp-${p.id}` === exercise)
  if (comp) return `Comping: ${comp.title}`
  const stage = /^capstone-([2-7])$/.exec(exercise)?.[1]
  if (stage) return `Capstone ${stage}: ${stageOf(Number(stage) as StageId).capstone.title}`
  const [prefix, name] = NAMES.find(([p]) => exercise.startsWith(p)) ?? [exercise, exercise]
  const step = STEPS[exercise.slice(prefix.length + 1)]
  return step ? `${name}, ${step}` : name
}
