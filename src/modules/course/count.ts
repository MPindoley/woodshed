import { median } from '../../audio/timing'
import type { Attempt } from '../../data/db'

/** One part of a counted check: `need` right of `of` items of a drill. */
export interface CountPart {
  /** The attempts it counts. */
  exercise: string
  /** What its items are, in the tally: 'degrees'. */
  what: string
  of: number
  need: number
  /** `of` is the most tries: the part ends at its last right one. */
  atMost?: true
  /** The slowest the median of the timed ones may be. */
  withinMs?: number
}

export const CHECKS: Record<'1.1' | '1.6' | '2.4', readonly CountPart[]> = {
  '1.1': [{ exercise: 'notes-find', what: 'notes', of: 20, need: 18, withinMs: 3000 }],
  '1.6': [
    { exercise: 'ear-degree-name', what: 'degrees', of: 20, need: 18 },
    { exercise: 'ear-quality-name', what: 'triads', of: 10, need: 9 },
    { exercise: 'ear-progression', what: 'progressions', of: 3, need: 3 },
  ],
  '2.4': [
    { exercise: 'tech-bend', what: 'bends', of: 12, need: 10, atMost: true },
    { exercise: 'tech-vibrato', what: 'vibratos', of: 6, need: 5, atMost: true },
  ],
}

type Try = Pick<Attempt, 'exercise' | 'result' | 'source' | 'ms'>

function countPart(p: CountPart, tries: readonly Try[]) {
  const mine = tries.filter((t) => t.exercise === p.exercise)
  const n = mine.length
  const right = mine.filter((t) => t.result === 'pass').length
  const timed = mine.flatMap((t) => t.ms ?? [])
  const medianMs = timed.length ? median(timed) : undefined
  const slow = p.withinMs !== undefined && medianMs !== undefined && medianMs > p.withinMs
  const over = n >= p.of || (p.atMost && right >= p.need)
  const missed = n - right > p.of - p.need || (over && slow)
  const speed = medianMs === undefined ? 'speed not measured' : `median ${(medianMs / 1000).toFixed(1)} s`
  return {
    ...p,
    n,
    right,
    medianMs,
    state: missed ? ('missed' as const) : over ? ('met' as const) : ('open' as const),
    text: `${right} of ${n} ${p.what}${p.withinMs === undefined ? '' : `, ${speed}`}`,
  }
}

/**
 * How a counted check stands after these tries: each part, the result once it is decided (every part met, or one
 * out of reach), who graded it, and the counts in words. What the mic was unsure of doesn't count.
 */
export function count(parts: readonly CountPart[], tries: readonly Try[]) {
  const counted = tries.filter((t) => t.result !== 'unsure' && parts.some((p) => p.exercise === t.exercise))
  const done = parts.map((p) => countPart(p, counted))
  const by = (s: Attempt['source']) => counted.some((t) => t.source === s)
  const result: 'pass' | 'miss' | null = done.some((p) => p.state === 'missed')
    ? 'miss'
    : done.every((p) => p.state === 'met')
      ? 'pass'
      : null
  const source: Attempt['source'] = by('self') ? 'self' : by('answer') ? 'answer' : 'mic'
  const text = done.flatMap((p) => (p.n ? p.text : [])).join(' · ')
  return { parts: done, result, source, text }
}
