import { Interval, Note } from 'tonal'
import type { Degree, IntervalRole } from './types'

const DEGREE_RE = /^(bb|b|##|#)?(\d+)$/

function parseDegree(degree: Degree): { acc: string; num: number } {
  const m = DEGREE_RE.exec(degree)
  if (!m) throw new Error(`Not a degree: ${degree}`)
  return { acc: m[1] ?? '', num: Number(m[2]) }
}

/** Degree number folded into one octave: 9 → 2, 11 → 4, 13 → 6. */
const simpleNum = (num: number) => ((num - 1) % 7) + 1

const isPerfect = (num: number) => [1, 4, 5].includes(simpleNum(num))

/** '1' → '1P', 'b3' → '3m', 'b5' → '5d', 'bb7' → '7d', '#11' → '11A'. */
export function degreeToInterval(degree: Degree): string {
  const { acc, num } = parseDegree(degree)
  const perfect = isPerfect(num)
  const q = perfect
    ? { '': 'P', b: 'd', bb: 'dd', '#': 'A', '##': 'AA' }[acc]
    : { '': 'M', b: 'm', bb: 'd', '#': 'A', '##': 'AA' }[acc]
  return `${num}${q}`
}

/** How many sharps and flats the notes at these intervals from a root carry: ('G#', ['1P', '7M']) → 3 (G#, F##). */
export const signs = (root: string, intervals: readonly string[]) =>
  intervals.reduce((sum, i) => sum + Note.get(Note.transpose(root, i)).acc.length, 0)

/** Inverse of degreeToInterval: '3m' → 'b3'. */
export function intervalToDegree(interval: string): Degree {
  const { num, alt, empty } = Interval.get(interval)
  if (empty) throw new Error(`Not an interval: ${interval}`)
  return (alt > 0 ? '#'.repeat(alt) : 'b'.repeat(-alt)) + num
}

/** Simple degree of a pitch class above a root: ('C', 'Eb') → 'b3'. */
export function degreeBetween(root: string, note: string): Degree {
  return intervalToDegree(Interval.distance(root, note))
}

/** Label for the "intervals" mode: '1' → 'R', 'b3' → 'm3', '#11' → 'A11'. */
export function intervalName(degree: Degree): string {
  if (degree === '1') return 'R'
  const { num, q } = Interval.get(degreeToInterval(degree))
  return `${q}${num}`
}

const ROLE_BY_NUM: Record<number, IntervalRole> = {
  1: 'root',
  2: 'ninth',
  3: 'third',
  4: 'eleventh',
  5: 'fifth',
  6: 'thirteenth',
  7: 'seventh',
}

/** Color family by spelling. Only altered 5ths and 9ths (b5 #5 b9 #9, b2 = b9) are 'altered'. */
export function intervalRole(degree: Degree): IntervalRole {
  const { acc, num } = parseDegree(degree)
  const n = simpleNum(num)
  if (acc && (n === 5 || n === 2)) return 'altered'
  return ROLE_BY_NUM[n]!
}
