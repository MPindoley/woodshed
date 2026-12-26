// Rhythm-guitar grids: constant-motion muting drills and the comping patterns (all original), one character per 16th.
import { Note } from 'tonal'
import { TUNINGS, midiAt } from '../theory/fretboard'
import { degreeToInterval } from '../theory/intervals'
import type { Degree, FretNote } from '../theory/types'

/** What the pick does on a 16th: strum the strings, scratch them muted, or swing past without touching them. */
export type Stroke = 'strum' | 'mute' | 'rest'

const STROKE: Record<string, Stroke> = { s: 'strum', x: 'mute', '.': 'rest' }

/** A constant-motion grid from text: `s` strum, `x` muted scratch, `.` rest; spaces and `|` are ignored. */
export function strokes(grid: string): Stroke[] {
  return [...grid.replace(/[\s|]/g, '')].map((c) => {
    const s = STROKE[c]
    if (!s) throw new Error(`Not a stroke: ${c} (use s, x or .)`)
    return s
  })
}

export interface MutingDrill {
  id: string
  title: string
  /** One plain line of what to do. */
  line: string
  grid: string
}

/** Constant-motion presets: one bar of 16ths each. The first is the starting grid. */
export const MUTING_DRILLS: readonly MutingDrill[] = [
  {
    id: 'basic',
    title: 'Strum and scratch',
    line: 'Strum every 16th; on 2 and 4 relax the fret hand so the strum turns into a muted scratch.',
    grid: 'ssss xsss ssss xsss',
  },
  {
    id: 'scratch',
    title: 'Left-hand scratch',
    line: 'Rest the fret hand across the strings without pressing, so every x is a dead scratch; squeeze the chord only on the strums.',
    grid: 'sxxx xxsx xxxs xxsx',
  },
  {
    id: 'palm',
    title: 'Palm mute',
    line: 'Rest the edge of the picking hand on the strings by the bridge: the x steps chug, the strums lift the palm and ring, the up-strokes miss.',
    grid: 's.x. x.x. x.s. x.x.',
  },
  {
    id: 'ghost',
    title: 'Ghost notes',
    line: 'Strum hard on 2 and 4; every x between is a ghost, as soft as you can make it, with the fret hand muting.',
    grid: 'xxxx sxxx xxxx sxxx',
  },
]

/** A fretted note of a shape: string 1 = high E, the absolute fret in standard tuning, its degree from the root. */
export interface CompNote {
  string: number
  fret: number
  degree: Degree
}

export interface CompShape {
  /** What it is called on screen (ASCII; shown through `music()`). */
  name: string
  /** The chord in focus, which the degrees are measured from. */
  root: string
  notes: CompNote[]
}

export interface CompPattern {
  id: string
  title: string
  kind: 'chords' | 'double-stops' | 'single-notes'
  /** The harmony it plays over, e.g. 'Em7 A'. */
  chord: string
  /** One plain line of what to do. */
  line: string
  bpm: number
  /** Swing on the 16ths, 50–75 (straight when absent). */
  swing?: number
  /** Keyed by the letter that strums them in the grid. */
  shapes: Record<string, CompShape>
  /**
   * One character per 16th, bars of 16: a shape's letter strums it, `x` scratches the shape in hand muted, `-` lets
   * the last strum ring while the pick misses, `.` is a rest (the fret hand lets go, the pick misses).
   */
  grid: string
}

const n = (string: number, fret: number, degree: Degree): CompNote => ({ string, fret, degree })

/** Eight original patterns: funk and R&B chords on the top strings, double stops, single-note funk lines. */
export const COMPING: readonly CompPattern[] = [
  {
    id: 'stabs',
    title: 'Top-string stabs',
    kind: 'chords',
    chord: 'Em7 A',
    line: 'Stab each triad and let go at once (the fret hand lifts to choke it); the x steps are muted scratches.',
    bpm: 96,
    shapes: {
      a: { name: 'Em', root: 'E', notes: [n(3, 9, '1'), n(2, 8, 'b3'), n(1, 7, '5')] },
      b: { name: 'A', root: 'A', notes: [n(3, 9, '5'), n(2, 10, '1'), n(1, 9, '3')] },
    },
    grid: 'a.x. .xa. x.xa ..x. | b.x. .xb. x.xb ..x.',
  },
  {
    id: 'ninth',
    title: 'Ninth-chord funk',
    kind: 'chords',
    chord: 'E9',
    line: 'Land the E9 on the beat; the same shape a fret lower on the last 16th leads back up into it.',
    bpm: 92,
    shapes: {
      a: { name: 'E9', root: 'E', notes: [n(4, 6, '3'), n(3, 7, 'b7'), n(2, 7, '9')] },
      b: { name: 'Eb9', root: 'Eb', notes: [n(4, 5, '3'), n(3, 6, 'b7'), n(2, 6, '9')] },
    },
    grid: 'a-x. x.a. x.x. a.xb',
  },
  {
    id: 'rnb',
    title: 'R&B ringing triads',
    kind: 'chords',
    chord: 'Dmaj9',
    line: 'Strum light and let the triads ring over the D; between them the pick keeps swinging past the strings.',
    bpm: 76,
    swing: 58,
    shapes: {
      a: { name: 'F#m', root: 'D', notes: [n(3, 11, '3'), n(2, 10, '5'), n(1, 9, '7')] },
      b: { name: 'A', root: 'D', notes: [n(3, 9, '9'), n(2, 10, '5'), n(1, 9, '7')] },
    },
    grid: 'a--- --xa ---- b--x',
  },
  {
    id: 'backbeat',
    title: 'Backbeat with rests',
    kind: 'chords',
    chord: 'Bm7',
    line: 'Only 2 and 4 sound: keep the pick hand moving in 16ths just above the strings in between.',
    bpm: 84,
    shapes: {
      a: { name: 'D', root: 'B', notes: [n(4, 12, 'b3'), n(3, 11, '5'), n(2, 10, 'b7')] },
    },
    grid: '.... a-.. .... a-.x',
  },
  {
    id: 'guide',
    title: 'Guide-tone double stops',
    kind: 'double-stops',
    chord: 'A7 D7',
    line: 'Two notes only, the 3rd and the 7th, on the G and B strings; the other fingers lie on the strings to keep them quiet.',
    bpm: 88,
    shapes: {
      a: { name: 'A7', root: 'A', notes: [n(3, 6, '3'), n(2, 8, 'b7')] },
      b: { name: 'D7', root: 'D', notes: [n(3, 5, 'b7'), n(2, 7, '3')] },
    },
    grid: 'a-.x .xa- .xa. x.x. | b-.x .xb- .xb. x.xa',
  },
  {
    id: 'thirds',
    title: 'Thirds on the top two',
    kind: 'double-stops',
    chord: 'C F G',
    line: 'Pairs a 3rd apart on the B and E strings, one finger each; the pick hits only those two strings.',
    bpm: 80,
    swing: 56,
    shapes: {
      a: { name: 'C', root: 'C', notes: [n(2, 5, '3'), n(1, 3, '5')] },
      b: { name: 'F', root: 'F', notes: [n(2, 6, '1'), n(1, 5, '3')] },
      c: { name: 'G', root: 'G', notes: [n(2, 8, '1'), n(1, 7, '3')] },
    },
    grid: 'a-.x .xa- .xa- x.x. | b-.x .xb. c-.x .xc.',
  },
  {
    id: 'line-e',
    title: 'Dead-note line in E',
    kind: 'single-notes',
    chord: 'Em7',
    line: 'One note at a time; on each x keep the finger on the string but stop pressing, so the pick clicks dead.',
    bpm: 90,
    shapes: {
      a: { name: 'E', root: 'E', notes: [n(5, 7, '1')] },
      b: { name: 'G', root: 'E', notes: [n(5, 10, 'b3')] },
      c: { name: 'A', root: 'E', notes: [n(4, 7, '4')] },
      d: { name: 'B', root: 'E', notes: [n(4, 9, '5')] },
      e: { name: 'D', root: 'E', notes: [n(3, 7, 'b7')] },
    },
    grid: 'a.xa .xb. a.x. c.xd | a.xa .xb. e.d. c.b.',
  },
  {
    id: 'line-a',
    title: 'Upbeat line in A',
    kind: 'single-notes',
    chord: 'A7',
    line: 'The notes fall on the e and the a, all up-strokes; the down-strokes between are dead scratches or misses.',
    bpm: 84,
    shapes: {
      a: { name: 'A', root: 'A', notes: [n(4, 7, '1')] },
      b: { name: 'C#', root: 'A', notes: [n(3, 6, '3')] },
      c: { name: 'D', root: 'A', notes: [n(3, 7, '4')] },
      d: { name: 'E', root: 'A', notes: [n(3, 9, '5')] },
      e: { name: 'C', root: 'A', notes: [n(3, 5, 'b3')] },
    },
    grid: '.axb xc.d xexb xa..',
  },
]

// shortcut: the shapes are written for standard tuning; other tunings would need them re-fretted.
/** A shape's notes on the neck, spelled from its root. */
export function shapeNotes(shape: CompShape): FretNote[] {
  return shape.notes.map(({ string, fret, degree }) => ({
    string,
    fret,
    degree,
    midi: midiAt(TUNINGS.standard, string, fret),
    note: Note.pitchClass(Note.transpose(shape.root, degreeToInterval(degree))),
  }))
}

/** Every note the pattern uses, once each (the shapes not in hand show as ghosts on the board). */
export function patternNotes(p: CompPattern): FretNote[] {
  const all = Object.values(p.shapes).flatMap(shapeNotes)
  return all.filter((x, i) => all.findIndex((y) => y.string === x.string && y.fret === x.fret) === i)
}

/** The pattern as played over a capo: as written when every shape sits above it, else the same shapes 12 frets up. */
export function overCapo(p: CompPattern, capo: number): CompPattern {
  const shapes = Object.entries(p.shapes)
  if (shapes.every(([, s]) => s.notes.every((n) => n.fret >= capo))) return p
  const up = (s: CompShape) => ({ ...s, notes: s.notes.map((n) => ({ ...n, fret: n.fret + 12 })) })
  return { ...p, shapes: Object.fromEntries(shapes.map(([k, s]) => [k, up(s)])) }
}

export interface CompStep {
  stroke: Stroke
  /** The shape strummed, or held under a scratch. */
  shape?: string
  /** Steps the sound lasts: a strum rings through the holds after it, a scratch is one step, a rest none. */
  ring: number
}

/** The pattern step by step. */
export function compSteps(p: CompPattern): CompStep[] {
  const g = [...p.grid.replace(/[\s|]/g, '')]
  let held = g.find((c) => c in p.shapes)
  return g.map((c, i) => {
    if (c in p.shapes) {
      held = c
      let ring = 1
      while (g[i + ring] === '-') ring++
      return { stroke: 'strum', shape: c, ring }
    }
    if (c === 'x') return { stroke: 'mute', shape: held, ring: 1 }
    return { stroke: 'rest', ring: 0 }
  })
}
