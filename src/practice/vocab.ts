// The Vocabulary block's logic (CLAUDE.md 2026-12-22): the lick of the day, its five steps, and the technique that
// opens the block.
import type { Attempt } from '../data/db'
import { lickNotes, type Lick, type LickNote, type LickTechnique } from '../theory/licks'
import { displace, invert, truncate } from '../theory/mutate'
import { dayNumber } from './calendar'
import { ANCHOR, stageOf, type StageId } from './curriculum'

/** The five steps, saved as `lick-<id>-<step>`: 1–3 in the Vocabulary block, 4 in Application, 5 in Create. */
export const LICK_STEPS = ['slow', 'positions', 'keys', 'solo', 'variation'] as const
export type LickStep = (typeof LICK_STEPS)[number]
const LEARN: readonly LickStep[] = ['slow', 'positions', 'keys']

export const lickExercise = (id: string, step: LickStep) => `lick-${id}-${step}`
/** The review card of a lick that has passed steps 1–3. */
export const lickCard = (id: string) => `lick:${id}`

export function parseLickExercise(exercise: string): { id: string; step: LickStep } | undefined {
  const m = /^lick-(.+)-([a-z]+)$/.exec(exercise)
  const step = m?.[2] as LickStep | undefined
  return m && step && LICK_STEPS.includes(step) ? { id: m[1]!, step } : undefined
}

/** The steps a lick has passed, by the mic or by Matt's own grade (an unsure or a miss never counts). */
export function passedSteps(id: string, attempts: readonly Attempt[]) {
  const out = new Set<LickStep>()
  for (const a of attempts) {
    const p = a.result === 'pass' ? parseLickExercise(a.exercise) : undefined
    if (p?.id === id) out.add(p.step)
  }
  return out
}

const learned = (id: string, attempts: readonly Attempt[]) => {
  const done = passedSteps(id, attempts)
  return LEARN.every((s) => done.has(s))
}

/**
 * The lick of the day: the first lick of the stage's pool whose steps 1–3 have not all passed, at its first missing
 * step. Once every lick is learned, the one played longest ago comes back in three keys.
 */
export function lickOfTheDay(
  pool: readonly Lick[],
  attempts: readonly Attempt[],
): { lick: Lick; step: LickStep } | undefined {
  for (const lick of pool) {
    const done = passedSteps(lick.id, attempts)
    const step = LEARN.find((s) => !done.has(s))
    if (step) return { lick, step }
  }
  const last = (id: string) =>
    Math.max(
      -Infinity,
      ...attempts.filter((a) => parseLickExercise(a.exercise)?.id === id).map((a) => a.time),
    )
  const oldest = [...pool].sort((a, b) => last(a.id) - last(b.id))[0]
  return oldest && { lick: oldest, step: 'keys' }
}

/** The review cards of the pool's licks that have passed steps 1–3 (they join the `lick` deck). */
export const learnedLicks = (pool: readonly Lick[], attempts: readonly Attempt[]) =>
  pool.filter((l) => learned(l.id, attempts)).map((l) => lickCard(l.id))

/** A Technique Lab drill: the lick techniques, plus the acoustic set. Saved as `tech-<id>`. */
export type TechniqueId = LickTechnique | 'travis' | 'fingerstyle' | 'percussion'
export const techExercise = (id: TechniqueId) => `tech-${id}`

const ACOUSTIC: readonly TechniqueId[] = ['travis', 'fingerstyle']

/**
 * The 2 minutes that open the Vocabulary block. Electric: the stage's own technique if it has one (double stops at
 * stage 5), else the lick's first technique, else vibrato. Acoustic: Travis picking or fingerstyle by day (Travis at
 * a stage with its own technique).
 */
export function techniqueFor(
  lick: Lick | undefined,
  guitar: 'electric' | 'acoustic',
  stage: StageId,
  date: string,
): TechniqueId {
  const own = stageOf(stage).technique
  if (guitar === 'acoustic') return own ? 'travis' : ACOUSTIC[(((dayNumber(date) - ANCHOR) % 2) + 2) % 2]!
  return own ?? lick?.techniques[0] ?? 'vibrato'
}

/**
 * The pitches a lick settles on, in order, as the mic hears them (Application's check): the top of a double stop, a
 * bend's target in place of its fretted start, a release back down; muted notes have none.
 */
export function lickShape(notes: readonly LickNote[]): number[] {
  const onsets = [...new Set(notes.map((n) => n.at))].sort((a, b) => a - b)
  return onsets.flatMap((at) => {
    const top = notes
      .filter((n) => n.at === at && !n.tech.includes('mute'))
      .sort((a, b) => b.midi - a.midi)[0]
    if (!top) return []
    if (!top.bend) return [top.midi]
    return top.tech.includes('release') ? [top.midi + top.bend, top.midi] : [top.midi + top.bend]
  })
}

type Mutation = (notes: LickNote[], lick: Lick, tonic: string, capo: number) => LickNote[]
const half = (notes: LickNote[]) => Math.ceil(new Set(notes.map((n) => n.at)).size / 2)
/** In 16ths an 8th is 2 steps and a beat 4; on a triplet grid, 1 and 3. */
const VARIATIONS: readonly [string, Mutation][] = [
  ['Move it an 8th later', (n, l) => displace(n, (l.perBeat ?? 4) === 3 ? 1 : 2)],
  ['Move it a beat later', (n, l) => displace(n, l.perBeat ?? 4)],
  ['Turn it upside down', (n, l, tonic, capo) => invert(n, tonic, l.scale, capo)],
  ['Play only its first half', (n, l) => truncate(n, half(n), 'start', l.perBeat)],
  ['Play only its last half', (n, l) => truncate(n, half(n), 'end', l.perBeat)],
]

/** Create's suggestion for step 5: one mutation of the lick in `tonic`, a different one each day. */
export function variationFor(lick: Lick, tonic: string, date: string, capo = 0) {
  const [words, mutate] = VARIATIONS[(((dayNumber(date) - ANCHOR) % 5) + 5) % 5]!
  return { words, notes: mutate(lickNotes(lick, tonic, undefined, capo), lick, tonic, capo) }
}
