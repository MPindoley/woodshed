import { Interval, Note } from 'tonal'
import { QUALITIES, type QualityId } from '../../theory/chords'
import { degreeToInterval } from '../../theory/intervals'
import type { RealizedChord } from '../../theory/numbers'

/** Where a string's overtones fall, in semitones over it, and which partial each is (the 7th fits no semitone). */
const PARTIALS = [
  [0, 1],
  [12, 2],
  [19, 3],
  [24, 4],
  [28, 5],
  [31, 6],
  [36, 8],
  [38, 9],
  [40, 10],
  [43, 12],
] as const
/** Each partial fades by this much against the one before it (on the square-root scale the spectrum is read in). */
const WEIGHTS = PARTIALS.map(([up, n]) => [up, 0.8 ** (n - 1)] as const)
/** The band's bass goes down to E1; the guitar starts an octave up, and its frets end near E6. */
const BASS = 28
const GUITAR = 40
const NOTES = Array.from({ length: 60 }, (_, i) => BASS + i)
const ROUNDS = 60
/** A strum carries at least this many times what the bass under it does. */
const OVER_BASS = 1.5

/**
 * The notes behind a strum's semitone spectrum, folded into the 12 pitch classes from C and scaled to length 1. A string
 * brings its overtones (a C has a G and an E in it), so the spectrum is explained by the strings that would sound like
 * it: non-negative least squares, by multiplicative updates. Notes under the guitar's range are the band's bass; with little
 * more than that sounding it is all zeros.
 */
export function strumChroma(semis: readonly number[]): number[] {
  const heard = semis.map(Math.sqrt)
  const reach = (note: number, xs: readonly number[]) =>
    WEIGHTS.reduce((s, [up, w]) => s + w * (xs[note + up] ?? 0), 0)
  const wanted = NOTES.map((n) => reach(n, heard))
  let level = NOTES.map(() => 1)
  for (let round = 0; round < ROUNDS; round++) {
    const model = new Array<number>(semis.length).fill(0)
    NOTES.forEach((n, i) =>
      WEIGHTS.forEach(([up, w]) => {
        if (n + up < model.length) model[n + up]! += w * level[i]!
      }),
    )
    level = level.map((x, i) => (x * wanted[i]!) / (reach(NOTES[i]!, model) || 1))
  }
  const chroma = new Array<number>(12).fill(0)
  let bass = 0
  NOTES.forEach((n, i) => (n < GUITAR ? (bass += level[i]!) : (chroma[n % 12]! += level[i]!)))
  // What a bass alone leaves over up here is its own overtones: a major chord nobody played.
  const size = chroma.reduce((s, x) => s + x, 0) < OVER_BASS * bass ? Infinity : Math.hypot(...chroma) || 1
  return chroma.map((x) => x / size)
}

const IDS = Object.keys(QUALITIES) as QualityId[]
const formulaOf = (q: QualityId): readonly string[] => QUALITIES[q].formula
const semi = (degree: string) => Interval.semitones(degreeToInterval(degree))! % 12

/** The other thing each degree could be: hearing that one louder is hearing another chord. */
const INSTEAD: Record<string, readonly string[]> = {
  '3': ['b3'],
  b3: ['3'],
  '2': ['3', 'b3'],
  '4': ['3', 'b3'],
  '5': ['b5', '#5'],
  b5: ['5'],
  '#5': ['5'],
  '7': ['b7'],
  b7: ['7'],
  bb7: ['b7'],
}
/** A strum at or above this share of a chord's own notes can be that chord. */
const FIT = 0.7
/** The root must carry this much, and the 3rd (or the 4th or 2nd in its place) this much: a power chord has none. */
const ROOT = 0.15
const THIRD = 0.25
/** A 5th or a 7th may be left out of a voicing: what stands in for it must be clearly louder to count against it. */
const CLEAR = 0.1

const holds = (a: QualityId, b: QualityId) => formulaOf(b).every((d) => formulaOf(a).includes(d))
/** The same chord, plainer, or richer by a 7th. (Not by a 6th: a C6 is an Am7.) */
const alike = (a: QualityId, b: QualityId) =>
  holds(b, a) || (holds(a, b) && formulaOf(a).length === 4 && /7$/.test(formulaOf(a).at(-1)!))

type ChordLike = Pick<RealizedChord, 'root' | 'quality'>

/**
 * Whether a strum is the expected chord, in any voicing: it fits better than the chart's `others` and the chords easily
 * taken for it. It tells the root, major from minor from sus, and a 7 from a maj7. Whether the 7th or an extension is
 * there at all it can't tell for sure, so the plainer chord counts (a 9 played as a 7, or as its triad). A no means "not
 * sure", never "wrong": strings that barely ring look the same as wrong ones.
 */
export function chordHeard(
  semis: readonly number[],
  expected: ChordLike,
  others: readonly ChordLike[] = [],
): boolean {
  const chroma = strumChroma(semis)
  const root = Note.chroma(expected.root)!
  const pc = (degree: string) => (root + semi(degree)) % 12
  const tones = (r: number, q: QualityId) => formulaOf(q).map((d) => (r + semi(d)) % 12)
  const fit = (pcs: readonly number[]) => pcs.reduce((s, x) => s + chroma[x]!, 0) / Math.sqrt(pcs.length)

  const own = Math.max(...IDS.filter((q) => alike(q, expected.quality)).map((q) => fit(tones(root, q))))
  if (own < FIT || chroma[root]! < ROOT) return false
  const mine = tones(root, expected.quality)
  for (const d of formulaOf(expected.quality)) {
    const third = /^(b?3|2|4)$/.test(d)
    const here = chroma[pc(d)]!
    if (third && here < THIRD) return false
    const instead = (INSTEAD[d] ?? []).map(pc).filter((x) => !mine.includes(x))
    if (instead.some((x) => chroma[x]! > here + (third ? 0 : CLEAR))) return false
  }
  // Triads elsewhere, unless this chord holds one whole (a C6 without its 5th is an Am): then only the chart's own count.
  const elsewhere = Array.from({ length: 11 }, (_, i) => (root + i + 1) % 12)
    .flatMap((r) => [tones(r, 'maj'), tones(r, 'min')])
    .filter((t) => !t.every((x) => mine.includes(x)))
  const chart = others.filter((o) => Note.chroma(o.root) !== root)
  return [...elsewhere, ...chart.map((o) => tones(Note.chroma(o.root)!, o.quality))].every(
    (t) => fit(t) <= own,
  )
}
