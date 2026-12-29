// Shapes to comp a chart with: the open and barre chords every player knows, or triads or shells led one to the next.
import { Note } from 'tonal'
import { chord, QUALITIES, type QualityId } from './chords'
import { midiAt, neck, type NeckOptions } from './fretboard'
import { triads, type TriadQuality } from './triads'
import type { FretNote } from './types'
import { closest, leadThrough } from './voice-leading'
import { voicings } from './voicings'

export type ShapeKind = 'open' | 'triads' | 'shells'
interface Named {
  root: string
  quality: QualityId
}

/** Shapes with the root lowest that move up the neck, each written where it is easiest to read. */
const MOVABLE: Record<QualityId, string> = {
  maj: '022100 x02220',
  min: '022000 x02210',
  dim: 'x0121x 1231xx',
  aug: 'x3211x 1x322x',
  sus2: 'x02200 xx0230',
  sus4: '022200 x02230',
  '6': '022120 x02222',
  '7': '020100 x02020',
  maj7: '0x110x x02120',
  m7: '020000 x02010',
  m7b5: 'x2323x 1x110x',
  dim7: 'x2313x 1x010x',
  add9: 'x3203x 022102',
  '9': 'x3233x 020102',
  maj9: 'x3243x 1x2213',
  m9: 'x3133x 0x0002',
  '11': 'x00000 020202',
  '13': '0x0122 x32355',
  '7#9': 'x7678x 0x0133',
  '7b9': 'x2121x 0x0101',
}
/** Shapes that ring open strings: only at the nut, or behind the capo. */
const OPEN: Partial<Record<QualityId, string>> = {
  maj: '320003 x32010 xx0232',
  min: 'xx0231',
  '7': '320001 x32310 xx0212 x21202',
  maj7: '320002 x32000 xx0222 021100',
  m7: 'xx0211',
  sus4: 'xx0233',
  sus2: '300233',
  add9: 'x32030',
}
/** Root, 7th (or 6th) and 3rd, on strings 6-4-3 and 5-4-3. */
const SHELLS: Partial<Record<QualityId, string>> = {
  '7': '0x01xx x545xx',
  maj7: '0x11xx x546xx',
  m7: '0x00xx x535xx',
  '6': '1x02xx x544xx',
}

const formulaOf = (q: QualityId): readonly string[] => QUALITIES[q].formula
/** The first of these whose notes are all in the chord. */
const plainer = <Q extends QualityId>(quality: QualityId, from: readonly Q[]) =>
  from.find((q) => formulaOf(q).every((d) => formulaOf(quality).includes(d)))
/** A chord's own triad; an 11, which has no 3rd, is a sus4. */
const triadOf = (q: QualityId) => plainer(q, ['maj', 'min', 'dim', 'aug', 'sus2'] as const) ?? 'sus4'

/** Every place on the neck where these charts are this chord, its root lowest. */
function placed({ root, quality }: Named, charts: string, movable: boolean, opts: NeckOptions): FretNote[][] {
  const { tuning, frets: last, capo } = neck(opts)
  const tones = chord(root, quality).notes
  return charts.split(' ').flatMap((text) => {
    if (!text) return []
    const at = [...text].flatMap((f, i) => (f === 'x' ? [] : [{ string: 6 - i, fret: Number(f) }]))
    const low = Math.min(...at.map((p) => p.fret))
    const starts = movable ? Array.from({ length: last - capo + 1 }, (_, i) => capo + i - low) : [capo]
    return starts.flatMap((up) => {
      const notes = at.flatMap(({ string, fret }) => {
        const midi = midiAt(tuning, string, fret + up)
        const tone = tones.find((t) => Note.chroma(t.note) === midi % 12)
        return tone && fret + up <= last ? [{ string, fret: fret + up, midi, ...tone }] : []
      })
      return notes.length === at.length && notes[0]!.degree === '1' ? [notes] : []
    })
  })
}

const reach = (notes: FretNote[]) => Math.max(...notes.map((n) => n.fret))

/** The shape lowest on the neck; in a tuning that has none of these, the first voicing that plays there. */
function openShape(c: Named, opts: NeckOptions): FretNote[] {
  const known = [
    ...placed(c, OPEN[c.quality] ?? '', false, opts),
    ...placed(c, MOVABLE[c.quality], true, opts),
  ]
  const [first, ...rest] = known.length ? known : voicings(c.root, c.quality, opts).map((v) => v.notes)
  return rest.reduce((a, b) => (reach(b) < reach(a) ? b : a), first ?? [])
}

function triadShapes({ root, quality }: Named, opts: NeckOptions): FretNote[][] {
  const plain = triadOf(quality)
  if (plain === 'sus2' || plain === 'sus4')
    return voicings(root, plain, { ...opts, strings: [4, 3, 2], rootInBass: false }).map((v) => v.notes)
  return ([0, 1, 2] as const).flatMap((inv) => triads(root, plain satisfies TriadQuality, inv, '4-3-2', opts))
}

function shellShapes(c: Named, opts: NeckOptions): FretNote[][] {
  const quality = plainer(c.quality, ['7', 'maj7', 'm7', '6'] as const)
  const shells = quality ? placed({ ...c, quality }, SHELLS[quality]!, true, opts) : []
  return shells.length ? shells : triadShapes(c, opts)
}

/** The highest fret a shape reaches, from the nut or the capo: every chord has one in there. */
const LOW = 8
/** The hand moves no further than this from one chord to the next while there is a shape nearer. */
const HAND = 5

const lowest = (notes: FretNote[]) => Math.min(...notes.map((n) => n.fret))

/**
 * One playable shape a chord. `open`: the same shape for a chord every time, as low as it goes. `triads` (strings 4-3-2)
 * and `shells` (a chord with no 7th as its triad) each move as little as they can from the one before, and stay low: the
 * smallest move every time would climb the neck, a 1 4 5 1 five frets a round.
 */
export function compShapes(chords: readonly Named[], kind: ShapeKind, opts: NeckOptions = {}): FretNote[][] {
  if (kind === 'open') return chords.map((c) => openShape(c, opts))
  const top = neck(opts).capo + LOW
  const made = new Map<string, FretNote[][]>()
  const path: FretNote[][] = []
  for (const c of chords) {
    const id = `${c.root} ${c.quality}`
    if (!made.has(id)) {
      const all = (kind === 'triads' ? triadShapes : shellShapes)(c, opts)
      const low = all.filter((s) => reach(s) <= top)
      made.set(id, low.length ? low : all)
    }
    const options = made.get(id)!
    const prev = path.at(-1)
    if (!prev) {
      path.push(...leadThrough([options]))
      continue
    }
    const near = options.filter((s) => Math.abs(lowest(s) - lowest(prev)) <= HAND)
    path.push(closest(prev, near.length ? near : options))
  }
  return path
}
