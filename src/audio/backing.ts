import { Interval, Note } from 'tonal'
import { QUALITIES } from '../theory/chords'
import { degreeToInterval } from '../theory/intervals'
import type { RealizedChord } from '../theory/numbers'
import type { Style } from './styles'

export type Part = 'kick' | 'snare' | 'hat' | 'open' | 'rim' | 'bass' | 'keys'

export interface BandEvent {
  part: Part
  /** Beats from the start of the bar. */
  at: number
  /** Beats; 0 for drums. */
  dur: number
  vel: number
  notes?: number[]
}

type ChordLike = Pick<RealizedChord, 'root' | 'quality' | 'bass'>

/** One character per step (drums, keys). */
export const cells = (pattern: string) => pattern.replace(/[|\s]/g, '').split('')
/** One token per step (bass). */
export const tokens = (pattern: string) => pattern.split(/[\s|]+/).filter(Boolean)

const VEL: Record<string, number> = { X: 1, x: 0.7, g: 0.3, o: 0.7 }
const mod = (a: number, n: number) => ((a % n) + n) % n
const chroma = (note: string) => Note.chroma(note) ?? 0
const semis = (degree: string) => Interval.semitones(degreeToInterval(degree)) ?? 0

/** Semitones above the root of the chord's own degree matching `re` (its 3rd, 5th or 7th), else `fallback`. */
function tone(c: ChordLike, re: RegExp, fallback: number) {
  const d = QUALITIES[c.quality].formula.find((f) => re.test(f))
  return d ? semis(d) : fallback
}

/** A bass guitar's low E. */
const LOW_E = 28
/** Lowest place of a pitch class from E1 up (MIDI 28–39). */
const low = (note: string) => LOW_E + mod(chroma(note) - 4, 12)

export function bassNote(token: string, c: ChordLike, next: ChordLike): number {
  const root = low(c.root)
  const fifth = tone(c, /^[b#]?5$/, 7)
  const steps: Record<string, number> = {
    3: tone(c, /^b?3$/, tone(c, /^[24]$/, 7)),
    5: fifth,
    6: 9,
    7: tone(c, /^(b|bb)?7$/, 10),
    8: 12,
    L: fifth - 12,
  }
  if (token === 'R') return c.bass ? low(c.bass) : root
  const midi = token === 'A' ? low(next.bass ?? next.root) - 1 : root + (steps[token] ?? 0)
  return midi < LOW_E ? midi + 12 : midi
}

/** A close voicing near middle C (at most 4 notes), moving the least from `prev`; ties go lower. */
export function keysVoicing(c: ChordLike, prev: number[]): number[] {
  const q = QUALITIES[c.quality]
  let degrees = q.formula.length > 4 ? q.formula.filter((d) => !q.optional.includes(d)) : q.formula
  if (degrees.length > 4) degrees = degrees.filter((d) => d !== '1') // the bass has the root
  const pcs = degrees.map((d) => mod(chroma(c.root) + semis(d), 12))
  const cost = (v: number[]) =>
    prev.length
      ? v.reduce((t, n) => t + Math.min(...prev.map((p) => Math.abs(n - p))), 0)
      : Math.abs(v.reduce((t, n) => t + n, 0) / v.length - 64)
  let best: number[] = []
  for (let bottom = 50; bottom < 62; bottom++) {
    if (!pcs.includes(bottom % 12)) continue
    // Close position: every other chord tone in the octave above the bottom note.
    const v = [bottom, ...pcs.filter((pc) => pc !== bottom % 12).map((pc) => bottom + mod(pc - bottom, 12))]
    v.sort((a, b) => a - b)
    if (!best.length || cost(v) < cost(best)) best = v
  }
  return best
}

/** One beat of a pattern on a triplet grid: its off-beats move to the 2nd and 3rd triplet. */
const inThree = (beat: string[]) => {
  if (beat.length === 3) return beat
  if (beat.length === 2) return [beat[0]!, '.', beat[1]!]
  const [a, b, c, d] = beat as [string, string, string, string]
  return [a, b, c === '.' || c === '_' ? d : c]
}

/**
 * A style for a bar of `beats` beats, whatever its own meter: its pattern cut, or gone round again by whole beats. Three
 * beats are a waltz: the downbeat, then the backbeat twice.
 * `three`: each beat splits in three (6/8, 12/8), so a straight pattern moves to the triplet grid.
 */
export function fitStyle(style: Style, beats: number, three = false): Style {
  const { steps } = style
  const regrid = three && steps !== 3
  if (beats === style.beats && !regrid) return style
  const fit = (pattern: string[]) =>
    Array.from({ length: beats }, (_, b) => {
      const from = (beats === 3 ? Math.min(b, 1) : b % style.beats) * steps
      const beat = pattern.slice(from, from + steps)
      return regrid ? inThree(beat) : beat
    }).flat()
  return {
    ...style,
    beats,
    ...(regrid && { steps: 3, swing: 0 }),
    drums: Object.fromEntries(Object.entries(style.drums).map(([v, p]) => [v, fit(cells(p)).join('')])),
    bass: fit(tokens(style.bass)).join(' '),
    keys: { ...style.keys, pattern: fit(cells(style.keys.pattern)).join('') },
  }
}

/**
 * One bar of a style over its chords (a split bar shares the steps evenly, or changes at `starts`, in beats), ending
 * toward `next`. Each chord gets its root in the bass as it comes, and the keys. Before the first of `starts` only the
 * drums play.
 * Returns the events and the last keys voicing, which the next bar leads from.
 */
export function arrangeBar(
  style: Style,
  bar: ChordLike[],
  next: ChordLike,
  prev: number[],
  starts?: readonly number[],
) {
  const n = style.beats * style.steps
  const at = (i: number) =>
    Math.floor(i / style.steps) + ((i % style.steps) + (i % 2 ? style.swing : 0)) / style.steps
  const seg = (i: number) =>
    starts ? starts.findLastIndex((s) => s <= i / style.steps + 1e-6) : Math.floor((i * bar.length) / n)
  const segStart = (i: number) => i > 0 && seg(i) !== seg(i - 1)
  const chordAt = (i: number) => bar[seg(i)]
  /** The first step after `i` that is not a hold, or the next chord, or the bar's end. */
  const until = (pattern: string[], i: number) => {
    let j = i + 1
    while (j < n && pattern[j] === '.' && !segStart(j)) j++
    return j
  }
  const events: BandEvent[] = []

  for (const [voice, pattern] of Object.entries(style.drums))
    cells(pattern).forEach((ch, i) => {
      const vel = VEL[ch]
      if (vel) events.push({ part: ch === 'o' ? 'open' : (voice as Part), at: at(i), dur: 0, vel })
    })

  const bass = tokens(style.bass)
  for (let i = 0; i < n; i++) {
    const t = segStart(i) ? 'R' : bass[i]!
    const c = chordAt(i)
    if (t === '.' || t === '_' || !c) continue
    const end = until(bass, i)
    const after = bar[seg(i) + 1] ?? next
    events.push({
      part: 'bass',
      at: at(i),
      dur: (at(end) - at(i)) * 0.9,
      vel: 0.8,
      notes: [bassNote(t, c, after)],
    })
  }

  const keys = cells(style.keys.pattern)
  const hits = new Set(keys.flatMap((ch, i) => (ch === '.' ? [] : [seg(i)])))
  const added = keys.includes('H') ? 'H' : 'x'
  let voicing = prev
  let holding = false
  for (let i = 0; i < n; i++) {
    const comes = i ? segStart(i) : bar.length > 1
    const ch: string = keys[i] !== '.' || !comes ? keys[i]! : holding ? 'H' : hits.has(seg(i)) ? '.' : added
    const c = chordAt(i)
    if (ch === '.' || !c) continue
    voicing = keysVoicing(c, voicing)
    const span = at(until(keys, i)) - at(i)
    holding = ch === 'H'
    events.push({
      part: 'keys',
      at: at(i),
      dur: holding ? span : Math.min(span, 1 / style.steps) * 0.9,
      vel: 0.6,
      notes: voicing,
    })
  }
  return { events, voicing }
}
