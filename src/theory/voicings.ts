import { Note } from 'tonal'
import { QUALITIES, chord, type QualityId } from './chords'
import { midiAt, neck, type NeckOptions } from './fretboard'
import type { Degree, FretNote } from './types'

export type VoicingType = 'open' | 'close' | 'drop2' | 'drop3' | 'shell' | 'triad+ext'

export interface Voicing {
  /** Fret per string from string 6 (low) to string 1; null = muted. */
  frets: (number | null)[]
  /** Played notes, low string first. */
  notes: FretNote[]
  span: number
  fingers: number
  types: VoicingType[]
}

export interface VoicingOptions extends NeckOptions {
  /** Highest minus lowest fretted note. 3 = fits in 4 frets (default). */
  maxSpan?: number
  rootInBass?: boolean
  type?: VoicingType
  /** Exact set of played strings. */
  strings?: number[]
  /** Every note's fret must be inside [from, to]. */
  window?: [number, number]
}

const isThird = (d: Degree) => /^b?3$/.test(d)
const isFifth = (d: Degree) => /^[b#]?5$/.test(d)
const isSeventhOr6 = (d: Degree) => /^(bb|b)?7$|^6$/.test(d)

/** Chord-chart string: x32010, or dash-separated when a fret has two digits. Frets count from the capo. */
export function chart(v: Pick<Voicing, 'frets'>, capo = 0): string {
  const frets = v.frets.map((f) => (f === null ? null : f - capo))
  return frets
    .map((f) => (f === null ? 'x' : String(f)))
    .join(frets.some((f) => f !== null && f > 9) ? '-' : '')
}

/**
 * Frets of a shape on some of the strings, low string first, with the strings named: "strings 4-3-2: 10 9 8".
 * More shapes on the same strings follow with "or". Frets count from the capo.
 */
export function stringFrets(shapes: Pick<FretNote, 'string' | 'fret'>[][], capo = 0): string {
  const low = shapes.map((s) => [...s].sort((a, b) => b.string - a.string))
  const strings = (low[0] ?? []).map((n) => n.string).join('-')
  return `strings ${strings}: ${low.map((s) => s.map((n) => n.fret - capo).join(' ')).join(' or ')}`
}

function classify(notes: FretNote[], quality: QualityId, capo: number): VoicingType[] {
  const types: VoicingType[] = []
  const midis = notes.map((n) => n.midi)
  const distinct = new Set(midis.map((m) => m % 12)).size
  const degrees = notes.map((n) => n.degree)
  if (notes.some((n) => n.fret === capo) && notes.every((n) => n.fret - capo <= 4)) types.push('open')
  if (notes.length === 4 && distinct === 4) {
    const [p0, p1, p2, p3] = midis as [number, number, number, number]
    const raised = p0 + 12
    if (p3 - p0 < 12) types.push('close')
    else if (p3 - p1 < 12 && raised > p2 && raised < p3) types.push('drop2')
    else if (p3 - p1 < 12 && raised > p1 && raised < p2) types.push('drop3')
    // A triad shape on three adjacent strings plus one color tone.
    const triad = QUALITIES[quality].formula.filter((d) => d === '1' || isThird(d) || isFifth(d))
    const hasTriadShape = [0, 1].some((i) => {
      const three = notes.slice(i, i + 3)
      return (
        three[0]!.string - three[2]!.string === 2 &&
        triad.length === 3 &&
        triad.every((d) => three.some((n) => n.degree === d))
      )
    })
    if (hasTriadShape) types.push('triad+ext')
  }
  if (
    notes.length === 3 &&
    distinct === 3 &&
    degrees[0] === '1' &&
    degrees.some(isThird) &&
    degrees.some(isSeventhOr6)
  )
    types.push('shell')
  return types
}

function fingersFor(notes: FretNote[], capo: number): number {
  const fretted = notes.filter((n) => n.fret > capo)
  if (!fretted.length) return 0
  const min = Math.min(...fretted.map((n) => n.fret))
  const atMin = fretted.filter((n) => n.fret === min).map((n) => n.string)
  const [lo, hi] = [Math.min(...atMin), Math.max(...atMin)]
  // One finger barres the lowest fret, unless an open string rings inside the barre.
  const barre = atMin.length > 1 && !notes.some((n) => n.fret === capo && n.string > lo && n.string < hi)
  return barre ? fretted.length - atMin.length + 1 : fretted.length
}

/** Every playable voicing of a chord, filtered by the options. */
export function voicings(root: string, quality: QualityId, opts: VoicingOptions = {}): Voicing[] {
  const { tuning, frets: lastFret, capo } = neck(opts)
  const { maxSpan = 3, rootInBass = true, type, strings, window } = opts
  const tones = chord(root, quality).notes
  const optional = QUALITIES[quality].optional
  const required = tones.filter((t) => !optional.includes(t.degree)).map((t) => t.degree)
  const count = tuning.strings.length
  const toneAt = (string: number, fret: number) => {
    const midi = midiAt(tuning, string, fret)
    const tone = tones.find((t) => Note.chroma(t.note) === midi % 12)
    return tone && { string, fret, midi, ...tone }
  }

  const found = new Map<string, Voicing>()
  for (let lo = capo + 1; lo <= lastFret; lo++) {
    // Choices per string, string 6 first: muted, open, or a chord tone inside [lo, lo + maxSpan].
    const choices: (FretNote | null)[][] = []
    for (let string = count; string >= 1; string--) {
      const c: (FretNote | null)[] = [null]
      for (const fret of [capo, ...range(lo, Math.min(lo + maxSpan, lastFret))]) {
        const n = toneAt(string, fret)
        if (n) c.push(n)
      }
      choices.push(c)
    }
    for (const combo of product(choices)) {
      const notes = combo.filter((n): n is FretNote => n !== null)
      if (notes.length < 3) continue
      const played = notes.map((n) => n.string)
      const interiorMutes = played[0]! - played[played.length - 1]! + 1 - played.length
      if (interiorMutes > 1) continue
      if (!required.every((d) => notes.some((n) => n.degree === d))) continue
      // Pitch must rise with the strings, so the lowest string is the bass.
      if (notes.some((n, i) => i > 0 && n.midi <= notes[i - 1]!.midi)) continue
      if (rootInBass && notes[0]!.degree !== '1') continue
      const fingers = fingersFor(notes, capo)
      if (fingers > 4) continue
      const fretted = notes.filter((n) => n.fret > capo).map((n) => n.fret)
      const span = fretted.length ? Math.max(...fretted) - Math.min(...fretted) : 0
      const frets = combo.map((n) => (n ? n.fret : null))
      const key = frets.join()
      if (!found.has(key))
        found.set(key, { frets, notes, span, fingers, types: classify(notes, quality, capo) })
    }
  }

  return [...found.values()]
    .filter((v) => !type || v.types.includes(type))
    .filter(
      (v) => !strings || v.notes.map((n) => n.string).join() === [...strings].sort((a, b) => b - a).join(),
    )
    .filter((v) => !window || v.notes.every((n) => n.fret >= window[0] && n.fret <= window[1]))
    .sort(
      (a, b) =>
        position(a, capo) - position(b, capo) ||
        b.notes.length - a.notes.length ||
        a.fingers - b.fingers ||
        chart(a).localeCompare(chart(b)),
    )
}

/** Open voicings first, then up the neck by the lowest fretted note (open strings ring at any position). */
const position = (v: Voicing, capo: number) => {
  if (v.types.includes('open')) return 0
  const fretted = v.notes.filter((n) => n.fret > capo).map((n) => n.fret)
  return fretted.length ? Math.min(...fretted) : 0
}

const range = (from: number, to: number) =>
  Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)

function* product<T>(lists: T[][], i = 0, acc: T[] = []): Generator<T[]> {
  if (i === lists.length) {
    yield acc
    return
  }
  for (const item of lists[i]!) yield* product(lists, i + 1, [...acc, item])
}
