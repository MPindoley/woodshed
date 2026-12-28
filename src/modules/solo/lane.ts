import type { Cell } from '../../fretboard/Fretboard'
import type { CardId, CardOptions } from '../../practice/cards'
import { pentatonicBoxes } from '../../theory/caged'
import { chord } from '../../theory/chords'
import { neck as neckOf, positions, type NeckOptions } from '../../theory/fretboard'
import { degreeBetween, degreeToInterval } from '../../theory/intervals'
import type { RealizedChord } from '../../theory/numbers'
import { enclosure, guideDegrees, minorHome } from '../../theory/solo'
import type { FretNote, Key, SpelledNote } from '../../theory/types'
import { standardIntervals, type TuningId } from '../../ui/settings'
import { Note } from 'tonal'

export type Reference = 'chord' | 'key'

export interface Position {
  name: string
  window: [number, number] | undefined
}

/**
 * Where to solo: the whole neck, or the key's five pentatonic boxes (minor boxes in a minor key or a blues, see
 * minorHome), each widened by a fret either side so the chord tones around it show. Boxes need the standard
 * intervals between strings: other tunings get the whole neck only.
 */
export function positionsFor(key: Key, chart: RealizedChord[][], opts: NeckOptions): Position[] {
  const { capo, frets, tuning } = neckOf(opts)
  const whole = { name: 'Whole neck', window: undefined }
  if (!standardIntervals(tuning.id as TuningId)) return [whole]
  const minor = minorHome(key, chart[0]?.[0])
  // Each box fits in more than one octave; take its lowest place on the neck.
  const boxes = pentatonicBoxes(key.tonic, minor ? 'minor' : 'major', opts)
    .map((b) => {
      const fs = b.notes.map((n) => n.fret)
      return { number: b.number, lo: Math.min(...fs), hi: Math.max(...fs) }
    })
    .sort((a, b) => a.number - b.number || a.lo - b.lo)
    .filter((b, i, all) => all[i - 1]?.number !== b.number)
  return [
    whole,
    ...boxes.map((b) => ({
      name: `Box ${b.number} · from fret ${b.lo - capo}`,
      window: [Math.max(capo, b.lo - 1), Math.min(frets, b.hi + 1)] as [number, number],
    })),
  ]
}

/**
 * Where to vary a lick: around the frets of its tab, widened by a fret either side as the boxes are. Tab is written
 * for the standard intervals between strings, so other tunings get the whole neck.
 */
export function lickWindow(played: number[], opts: NeckOptions): [number, number] | undefined {
  const { capo, frets, tuning } = neckOf(opts)
  if (!standardIntervals(tuning.id as TuningId)) return undefined
  const lo = Math.min(...played)
  return [Math.max(capo, lo - 1), Math.min(frets, Math.max(lo + 3, ...played) + 1)]
}

export interface LaneInput {
  key: Key
  chord: RealizedChord
  /** The next chord, when it differs and the change is a beat away; null otherwise. */
  coming: RealizedChord | null
  window: [number, number] | undefined
  /** 'free': free play over the key's pentatonic, or over `degrees` of the key. */
  card: CardId | 'free'
  degrees?: string[]
  options: CardOptions
  reference: Reference
  /** Guide-tone line targets for the current and the coming chord (Guide tones card). */
  guide: FretNote | null
  nextGuide: FretNote | null
  neck: NeckOptions
}

export interface Lane {
  notes: FretNote[]
  ghosts: FretNote[]
  rings: Cell[]
}

/** The cards that ask for degrees of the key: their neck counts from the key too, whatever the label setting. */
export const countsFromKey = (card: CardId | 'free') =>
  card === 'three' || card === 'rhythm' || card === 'mix'

const spell = (root: string, degree: string) => Note.transpose(root, degreeToInterval(degree))

/** The notes the neck shows for a card, at this moment of the changes. */
export function lane(i: LaneInput): Lane {
  const inside = (n: FretNote) => !i.window || (n.fret >= i.window[0] && n.fret <= i.window[1])
  const relabel = (n: FretNote): FretNote =>
    i.reference === 'key' || countsFromKey(i.card) ? { ...n, degree: degreeBetween(i.key.tonic, n.note) } : n
  const place = (notes: SpelledNote[]) => positions(notes, i.neck).filter(inside).map(relabel)
  const tones = (c: RealizedChord) => chord(c.root, c.quality).notes
  const guides = (c: RealizedChord) => tones(c).filter((n) => guideDegrees(c.quality).includes(n.degree))
  /** Key degrees, labeled from the chord root unless the reference is the key. */
  const keyNotes = (degrees: string[]) =>
    degrees.map((d) => {
      const note = spell(i.key.tonic, d)
      return { note, degree: degreeBetween(i.chord.root, note) }
    })
  const preview = i.coming ? place(guides(i.coming)) : []

  switch (i.card) {
    case 'free':
      return {
        notes: place(
          keyNotes(
            i.degrees ?? (i.key.mode === 'major' ? ['1', '2', '3', '5', '6'] : ['1', 'b3', '4', '5', 'b7']),
          ),
        ),
        ghosts: [],
        rings: [],
      }
    case 'three':
      return { notes: place(keyNotes(i.options.degrees)), ghosts: [], rings: [] }
    case 'rhythm':
      return { notes: place(keyNotes([i.options.degree])), ghosts: [], rings: [] }
    case 'string': {
      const notes = positions(tones(i.chord), i.neck)
        .filter((n) => n.string === i.options.string)
        .map(relabel)
      return { notes, ghosts: [], rings: [] }
    }
    case 'guide':
      return {
        notes: i.guide ? [relabel(i.guide)] : [],
        ghosts: i.coming && i.nextGuide ? [relabel(i.nextGuide)] : [],
        rings: [],
      }
    case 'enclose': {
      const notes = place(tones(i.chord))
      if (!i.coming) return { notes, ghosts: [], rings: [] }
      const target = tones(i.coming).find(
        (n) => n.degree === (i.options.target === '1' ? '1' : guideDegrees(i.coming!.quality)[0]),
      )!
      const spots = place([target])
      const around = spots.flatMap((s) => {
        const e = enclosure(target.note, s.midi, i.key)
        return positions(
          [
            { note: e.above.note, degree: degreeBetween(i.coming!.root, e.above.note) },
            { note: e.below.note, degree: degreeBetween(i.coming!.root, e.below.note) },
          ],
          i.neck,
        ).filter((n) => inside(n) && Math.abs(n.midi - s.midi) <= 2 && Math.abs(n.fret - s.fret) <= 2)
      })
      // Targets at one pitch on neighboring strings share a neighbor: show each spot once.
      const ghosts = new Map([...spots, ...around].map((n) => [`${n.string}:${n.fret}`, relabel(n)]))
      return { notes, ghosts: [...ghosts.values()], rings: spots }
    }
    case 'thirds': {
      const notes = place(tones(i.chord))
      const third = guideDegrees(i.chord.quality)[0]
      const rings = positions(tones(i.chord), i.neck).filter((n) => inside(n) && n.degree === third)
      return { notes, ghosts: preview, rings }
    }
    case 'mix': {
      // Each 3rd is a tone of the chord it belongs over: the key's 3 of the 1 chord, its b3 of the 4 chord.
      const notes = place(tones(i.chord))
      const target = { '1': '3', '4': 'b3' }[degreeBetween(i.key.tonic, i.chord.root)]
      return { notes, ghosts: preview, rings: notes.filter((n) => n.degree === target) }
    }
    default:
      return { notes: place(tones(i.chord)), ghosts: preview, rings: [] }
  }
}
