// What a lesson card plays and shows (lessons-1.ts, lessons-2.ts): short lines of notes, spelled by the theory engine.
import { chord, type QualityId } from '../theory/chords'
import { midiAt, TUNINGS } from '../theory/fretboard'
import { spellFrom, type LickNote, type NoteTech } from '../theory/licks'
import { parseBars, realize } from '../theory/numbers'
import { barHits } from '../theory/rhythms'
import type { ScaleId } from '../theory/scales'
import type { FretNote } from '../theory/types'
import { voicings } from '../theory/voicings'

export interface Line {
  notes: LickNote[]
  /** The key it is written in, for the staff. */
  tonic: string
  scale: ScaleId
  /** Grid steps a beat: 16ths, or the triplets of a shuffle. */
  perBeat: 3 | 4
  bpm: number
  click?: boolean
  /** On the neck alone; or as tab; or on the staff with the neck; or as a rhythm, with its count and pick strokes. */
  show: 'neck' | 'tab' | 'staff' | 'rhythm'
  /** What it is, over the neck and for screen readers. */
  label: string
  /** The neck writes note names, not degrees. */
  names?: boolean
  /** The chord changes: the neck shows only the moment that sounds (its first, at rest), not every note at once. */
  changes?: boolean
  /** Its chart, the bars in equal parts of the line; the one that sounds is boxed. */
  chart?: string
  /** What to do in each bar of the chart. */
  cues?: readonly string[]
}

/** A card: something to hear or see, and what it means. Text is ASCII (b3, F#), shown through `ChartText`. */
export interface Card {
  title: string
  text: string
  line?: Line
}

export interface Question {
  question: string
  answer: string
  /** Shown and played with the answer. */
  line?: Line
}

export interface Lesson {
  /** Two to four cards, then the question. */
  cards: Card[]
  question: Question
  /** One is asked on a recall day. Three, so two units taking turns by day still meet all of theirs. */
  recall: [Question, Question, Question]
}

export const line = (label: string, notes: LickNote[], rest: Partial<Line> = {}): Line => ({
  label,
  notes,
  tonic: 'C',
  scale: 'major',
  perBeat: 4,
  bpm: 90,
  show: 'neck',
  ...rest,
})

/** The line's length in grid steps; a counted rhythm runs to the end of its bar, rests included. */
export const stepsOf = (l: Line) => {
  const end = Math.max(0, ...l.notes.map((n) => n.at + n.dur))
  const bar = 4 * l.perBeat
  return l.show === 'rhythm' ? Math.ceil(end / bar) * bar : end
}

/** A place on the neck, spelled from a tonic. */
export function spot(string: number, fret: number, tonic = 'C', scale: ScaleId = 'major'): FretNote {
  const midi = midiAt(TUNINGS.standard, string, fret)
  return { string, fret, midi, ...spellFrom(tonic, midi, scale) }
}

/** Notes that start together. */
export const together = (notes: readonly FretNote[], at: number, dur: number): LickNote[] =>
  notes.map((n) => ({ ...n, at, dur, tech: [] }))

/** Notes one after another, `step` steps each, the last held for `last` (twice as long, unless said). */
export const run = (notes: readonly FretNote[], step = 2, last = 2 * step): LickNote[] =>
  notes.flatMap((n, i) => together([n], i * step, i === notes.length - 1 ? last : step))

/** Chords one after another, `len` steps each. */
export const strums = (chords: readonly (readonly FretNote[])[], len = 8): LickNote[] =>
  chords.flatMap((c, i) => together(c, i * len, len))

/** A melody: [string, fret, steps, marks, a bend's semitones] in turn. String 0 is a rest. */
export function tune(
  tonic: string,
  scale: ScaleId,
  notes: readonly (readonly [string: number, fret: number, dur: number, tech?: NoteTech[], bend?: number])[],
  from = 0,
): LickNote[] {
  let at = from
  return notes.flatMap(([string, fret, dur, tech = [], bend]) => {
    const start = at
    at += dur
    return string
      ? [{ ...spot(string, fret, tonic, scale), at: start, dur, tech, ...(bend && { bend }) }]
      : []
  })
}

/** A one-bar rhythm on muted strings (`x` a hit, `-` it goes on, `.` a rest), written on the staff's middle line. */
export const rhythm = (bar: string): LickNote[] =>
  barHits(bar).map((h) => ({ ...spot(3, 4), ...h, tech: ['mute'] }))

/** A 7th chord's shell (1, 3 and 7th) by fret 3 to 8, its root on string 6 or 5. */
export function shell(root: string, quality: QualityId): FretNote[] {
  const on = (strings: number[]) =>
    voicings(root, quality, { type: 'shell', strings, window: [3, 8], frets: 8 })[0]?.notes
  return (on([6, 4, 3]) ?? on([5, 4, 3]))!
}

/** A chart of 7th chords as shells, a strum a bar. */
export const shells = (chart: string, tonic: string, len = 4): LickNote[] =>
  strums(
    parseBars(chart).map((bar) => {
      const [c] = realize(bar, tonic)
      return shell(c!.root, c!.quality)
    }),
    len,
  )

/** A note's degree and name in a chord, kept where it is on the neck. */
export const inChord = (n: FretNote, root: string, quality: QualityId): FretNote => ({
  ...n,
  ...(chord(root, quality).notes.find((x) => x.note === n.note) ?? spellFrom(root, n.midi)),
})
