import { Note } from 'tonal'
import { placeInWindow } from './caged'
import { QUALITIES, chord, type QualityId } from './chords'
import { CHROMATIC } from './ear'
import { midiAt, neck, type NeckOptions } from './fretboard'
import { degreeBetween, degreeToInterval } from './intervals'
import { scale, type ScaleId } from './scales'
import type { Degree, FretNote, Key, SpelledNote } from './types'

/** The scale a chord comes from, on its own root: it always holds the chord's own tones. */
export const PARENT: Record<QualityId, ScaleId> = {
  maj: 'major',
  '6': 'major',
  maj7: 'major',
  maj9: 'major',
  sus2: 'major',
  sus4: 'major',
  add9: 'major',
  aug: 'whole-tone',
  '7': 'mixolydian',
  '9': 'mixolydian',
  '11': 'mixolydian',
  '13': 'mixolydian',
  '7#9': 'minor-pentatonic-3',
  '7b9': 'phrygian-dominant',
  min: 'dorian',
  m7: 'dorian',
  m9: 'dorian',
  dim: 'locrian',
  dim7: 'whole-half-diminished',
  m7b5: 'locrian',
}

export type Role = 'chord' | 'scale' | 'outside'

export interface ChordRef {
  root: string
  quality: QualityId
}

export interface HeardRole {
  role: Role
  note: string
  /** From the chord root. */
  degree: Degree
  /** From the key's tonic. */
  keyDegree: Degree
}

const mod = (a: number, n: number) => ((a % n) + n) % n
const chroma = (note: string) => Note.chroma(note)!
const spell = (root: string, degree: Degree) => Note.transpose(root, degreeToInterval(degree))
const keyScale = (key: Key) => scale(key.tonic, key.mode === 'major' ? 'major' : 'natural-minor')
const BLUE = ['b3', 'b5', 'b7']
/** Degrees a note may be named by over a chord; anything else (b1, #7, b4…) is renamed chromatically. */
const NAMEABLE = new Set([...CHROMATIC, '#2', '#5', 'b5', 'bb7', '9', 'b9', '#9', '11', '#11', '13', 'b13'])

/** The semitones above a chord's root that contradict its own 3rd or 7th: 3 over b3, 7 over b7, b7 over 7… */
const AGAINST: Record<Degree, number> = { '3': 3, b3: 4, '7': 10, b7: 11, bb7: 10 }

/** The blue clashes: over a chord with a major 3rd, the key's b3 or b7 as its b3, and the key's b5 as its 7. */
const isBlue = (aboveRoot: number, aboveTonic: number) =>
  (aboveRoot === 3 && [3, 10].includes(aboveTonic)) || (aboveRoot === 11 && aboveTonic === 6)

/**
 * What a played pitch is over a chord in a key: a chord tone; a scale tone (the key's scale, the key's blue
 * notes b3 b5 b7, or the chord's own scale); or outside, as is a note that contradicts the chord's own 3rd or 7th
 * (but the blue notes keep their rub over major and dominant chords). Spelled from the first of those that has it;
 * an outside note is named chromatically from the chord root.
 */
export function noteRole(midi: number, c: ChordRef, key: Key): HeardRole {
  const pc = mod(midi, 12)
  const hit = (notes: SpelledNote[]) => notes.find((n) => chroma(n.note) === pc)
  const tones = chord(c.root, c.quality).notes
  const inChord = hit(tones)
  const asScale =
    hit(keyScale(key)) ??
    hit(scale(c.root, PARENT[c.quality])) ??
    hit(BLUE.map((d) => ({ note: spell(key.tonic, d), degree: d })))
  const above = mod(pc - chroma(c.root), 12)
  const clash =
    tones.some((t) => AGAINST[t.degree] === above) &&
    !(tones.some((t) => t.degree === '3') && isBlue(above, mod(pc - chroma(key.tonic), 12)))
  const role: Role = inChord ? 'chord' : asScale && !clash ? 'scale' : 'outside'
  let note = (inChord ?? asScale)?.note
  let degree = inChord ? inChord.degree : note ? degreeBetween(c.root, note) : ''
  if (!note || !NAMEABLE.has(degree)) {
    degree = CHROMATIC[above]!
    note = spell(c.root, degree)
  }
  return { role, note, degree, keyDegree: degreeBetween(key.tonic, note) }
}

const THIRDISH = ['3', 'b3', '4', '11', '2', '9']
const SEVENTHISH = ['7', 'b7', 'bb7', '6', '13']
const FIFTHISH = ['5', 'b5', '#5']

/** The two notes that define a chord's sound: its 3rd and 7th, or its 3rd and 5th when it has no 7th. */
export function guideDegrees(quality: QualityId): [Degree, Degree] {
  const f = QUALITIES[quality].formula
  const first = (list: string[]) => list.find((d) => f.includes(d))
  return [first(THIRDISH) ?? '1', first(SEVENTHISH) ?? first(FIFTHISH) ?? '1']
}

/** Whether a chart's home is minor or a blues: a minor key, or a first chord on the tonic with a b3 or a b7. */
export function minorHome(key: Key, home: ChordRef | undefined) {
  if (key.mode === 'minor') return true
  return home?.root === key.tonic && QUALITIES[home.quality].formula.some((d) => d === 'b3' || d === 'b7')
}

/**
 * A guide-tone line through the changes inside a fret window: it starts on the first chord's 3rd nearest the
 * middle of the window, then each chord takes the guide tone nearest the last one (a tie goes lower).
 */
export function guideToneLine(
  chords: ChordRef[],
  window: [number, number],
  opts: NeckOptions = {},
): (FretNote | null)[] {
  const { tuning } = neck(opts)
  const middle = (midiAt(tuning, tuning.strings.length, window[0]) + midiAt(tuning, 1, window[1])) / 2
  let prev: number | null = null
  return chords.map((c) => {
    const notes = guideDegrees(c.quality).map((degree) => ({ note: spell(c.root, degree), degree }))
    const placed = placeInWindow(notes, window[0], window[1], opts)
    const from = prev ?? middle
    const pool = prev === null ? placed.filter((n) => n.degree === notes[0]!.degree) : placed
    const best = pool.reduce<FretNote | null>((b, n) => {
      if (!b) return n
      const d = Math.abs(n.midi - from) - Math.abs(b.midi - from)
      return d < 0 || (d === 0 && n.midi < b.midi) ? n : b
    }, null)
    if (best) prev = best.midi
    return best
  })
}

/** An enclosure of a target: the key's next scale tone above it and the half step below it. */
export function enclosure(target: string, midi: number, key: Key) {
  const tones = keyScale(key)
  let above = { note: target, midi }
  for (let up = 1; up <= 12; up++) {
    const n = tones.find((t) => chroma(t.note) === mod(midi + up, 12))
    if (n) {
      above = { note: n.note, midi: midi + up }
      break
    }
  }
  return { above, below: { note: Note.transpose(target, '-2m'), midi: midi - 1 } }
}

const steps = (m: number[]) => m.slice(1).map((x, i) => x - m[i]!)
const sign = (m: number[]) => steps(m).map(Math.sign)
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i])

/** The same pitches (any octave): the same intervals from the same pitch class. */
export const isRepeat = (a: number[], b: number[]) =>
  a.length === b.length && mod(a[0]! - b[0]!, 12) === 0 && same(steps(a), steps(b))

/** The same contour from another pitch class (a diatonic move changes the interval sizes, not the shape). */
export const isTransposed = (a: number[], b: number[]) =>
  a.length === b.length && mod(a[0]! - b[0]!, 12) !== 0 && same(sign(a), sign(b))

/** The contour mirrored: every rise a fall. */
export const isInverted = (a: number[], b: number[]) =>
  a.length === b.length &&
  a.length > 1 &&
  same(
    sign(a).map((x) => -x || 0),
    sign(b),
  )

const merged = (m: number[]) => m.filter((x, i) => x !== m[i - 1])

/**
 * Somewhere in `heard`, the motif's intervals note for note, from any pitch (any key or octave). A repeated note
 * counts once on both sides: the mic may hear a re-picked note as one.
 */
export function holdsShape(motif: number[], heard: number[]) {
  const [a, b] = [merged(motif), merged(heard)]
  return a.length > 1 && b.some((_, i) => same(steps(a), steps(b.slice(i, i + a.length))))
}

/** The motif, then at least two more notes. */
export const isExtended = (a: number[], b: number[]) =>
  b.length >= a.length + 2 && isRepeat(a, b.slice(0, a.length))
