import { Note } from 'tonal'
import { chord } from './chords'
import { midiAt, neck, type NeckOptions } from './fretboard'
import { SCALES, scale, type ScaleId } from './scales'
import type { FretNote, SpelledNote } from './types'

// shortcut: CAGED shapes and positions assume standard-interval tuning (standard, half step down);
// other tunings need their own templates when the Studio offers them.

export type CagedLetter = 'C' | 'A' | 'G' | 'E' | 'D'

interface Template {
  /** String holding the root that names the shape. */
  rootString: number
  /** Fret offsets from that root fret, string 6 to string 1; null = not played. */
  offsets: (number | null)[]
}

const T = (rootString: number, offsets: (number | null)[]): Template => ({ rootString, offsets })

const TEMPLATES: Record<'major' | 'minor', Record<CagedLetter, Template>> = {
  major: {
    C: T(5, [null, 0, -1, -3, -2, -3]),
    A: T(5, [null, 0, 2, 2, 2, 0]),
    G: T(6, [0, -1, -3, -3, -3, 0]),
    E: T(6, [0, 2, 2, 1, 0, 0]),
    D: T(4, [null, null, 0, 2, 3, 2]),
  },
  minor: {
    C: T(5, [null, 0, -2, -3, -2, null]),
    A: T(5, [null, 0, 2, 2, 1, 0]),
    G: T(6, [0, -2, -3, -3, 0, 0]),
    E: T(6, [0, 2, 2, 0, 0, 0]),
    D: T(4, [null, null, 0, 2, 3, 1]),
  },
}

/** Pentatonic box n (1–5) sits around this CAGED shape when box 1 starts on the root on low E. */
const BOX_LETTERS: CagedLetter[] = ['E', 'D', 'C', 'A', 'G']

export interface CagedShape {
  letter: CagedLetter
  frets: (number | null)[]
  notes: FretNote[]
}

const minFret = (notes: FretNote[]) => Math.min(...notes.map((n) => n.fret))

function spell(notes: SpelledNote[], midi: number) {
  return notes.find((n) => Note.chroma(n.note) === midi % 12)
}

/** Every CAGED shape of a major or minor chord that fits on the neck, lowest first. */
export function cagedShapes(root: string, quality: 'major' | 'minor', opts: NeckOptions = {}): CagedShape[] {
  const { tuning, frets: last, capo } = neck(opts)
  const tones = chord(root, quality === 'major' ? 'maj' : 'min').notes
  const out: CagedShape[] = []
  for (const [letter, t] of Object.entries(TEMPLATES[quality]) as [CagedLetter, Template][]) {
    for (let r = capo; r <= last; r++) {
      if (midiAt(tuning, t.rootString, r) % 12 !== Note.chroma(root)) continue
      const frets = t.offsets.map((o) => (o === null ? null : r + o))
      if (frets.some((f) => f !== null && (f < capo || f > last))) continue
      const notes = frets.flatMap((fret, i) => {
        if (fret === null) return []
        const string = 6 - i
        const midi = midiAt(tuning, string, fret)
        return [{ string, fret, midi, ...spell(tones, midi)! }]
      })
      out.push({ letter, frets, notes })
    }
  }
  return out.sort((a, b) => minFret(a.notes) - minFret(b.notes))
}

export interface ScaleShape {
  number: number
  letter?: CagedLetter
  notes: FretNote[]
}

/** Patterns of n notes per string, pattern k starting on scale note k on low E, every place they fit. */
function perString(root: string, id: ScaleId, n: number, opts: NeckOptions): ScaleShape[] {
  const { tuning, frets: last, capo } = neck(opts)
  const notes = scale(root, id)
  const chromas = new Set(notes.map((x) => Note.chroma(x.note)))
  const out: ScaleShape[] = []
  notes.forEach((start, k) => {
    for (let fret = capo; fret <= last; fret++) {
      let midi = midiAt(tuning, 6, fret)
      if (midi % 12 !== Note.chroma(start.note)) continue
      const shape: FretNote[] = []
      for (let string = 6; string >= 1; string--) {
        for (let i = 0; i < n; i++) {
          if (shape.length)
            do midi++
            while (!chromas.has(midi % 12))
          shape.push({ string, fret: midi - midiAt(tuning, string, 0), midi, ...spell(notes, midi)! })
        }
      }
      if (shape.every((x) => x.fret >= capo && x.fret <= last)) out.push({ number: k + 1, notes: shape })
    }
  })
  return out
}

/** The five pentatonic boxes (2 notes per string). Box 1 starts on the root on low E: the E shape. */
export function pentatonicBoxes(root: string, kind: 'major' | 'minor', opts: NeckOptions = {}): ScaleShape[] {
  const id = kind === 'major' ? 'major-pentatonic' : 'minor-pentatonic'
  return perString(root, id, 2, opts).map((b) => ({ ...b, letter: BOX_LETTERS[b.number - 1]! }))
}

/** Three-notes-per-string patterns, one starting on each scale degree. */
export function threeNps(root: string, id: ScaleId, opts: NeckOptions = {}): ScaleShape[] {
  return perString(root, id, 3, opts)
}

export interface ScalePosition {
  letter: CagedLetter
  notes: FretNote[]
}

/**
 * Scale notes inside a fret window, each pitch once. A pitch goes on the highest string that reaches it,
 * so open strings win at the nut.
 */
export function placeInWindow(
  notes: SpelledNote[],
  lo: number,
  hi: number,
  opts: NeckOptions = {},
): FretNote[] {
  const { tuning } = neck(opts)
  const placed: FretNote[] = []
  let ceiling = Infinity
  for (let string = 1; string <= tuning.strings.length; string++) {
    const onString: FretNote[] = []
    for (let fret = lo; fret <= hi; fret++) {
      const midi = midiAt(tuning, string, fret)
      const n = spell(notes, midi)
      if (n && midi < ceiling) onString.push({ string, fret, midi, ...n })
    }
    if (onString.length) ceiling = onString[0]!.midi
    placed.unshift(...onString)
  }
  return placed
}

/** The scale around each CAGED shape of its tonic chord: a 5-fret window starting one fret below the shape. */
export function scalePositions(root: string, id: ScaleId, opts: NeckOptions = {}): ScalePosition[] {
  const { frets: last, capo } = neck(opts)
  const notes = scale(root, id)
  return cagedShapes(root, SCALES[id].tonic, opts).map(({ letter, notes: shape }) => {
    const lo = Math.max(capo, minFret(shape) - 1)
    return { letter, notes: placeInWindow(notes, lo, Math.min(last, lo + 4), opts) }
  })
}

/** Blues boxes: the minor pentatonic boxes plus the b5, or the major pentatonic boxes plus the b3. */
export function bluesBoxes(root: string, kind: 'major' | 'minor', opts: NeckOptions = {}): ScaleShape[] {
  const notes = scale(root, kind === 'minor' ? 'blues' : 'major-blues')
  return pentatonicBoxes(root, kind, opts).map((box) => {
    const frets = box.notes.map((n) => n.fret)
    return { ...box, notes: placeInWindow(notes, Math.min(...frets), Math.max(...frets), opts) }
  })
}
