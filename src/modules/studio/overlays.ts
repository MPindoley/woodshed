import { Note } from 'tonal'
import { cagedShapes, type CagedLetter } from '../../theory/caged'
import { QUALITIES, chord, type QualityId } from '../../theory/chords'
import { positions, type NeckOptions } from '../../theory/fretboard'
import { degreeToInterval } from '../../theory/intervals'
import { scale, type ScaleId } from '../../theory/scales'
import { scaleName } from '../scales/shapes'
import { triads, type Inversion, type StringSet, type TriadQuality } from '../../theory/triads'
import type { Degree, FretNote } from '../../theory/types'
import { chart, voicings } from '../../theory/voicings'

export type OverlayKind = 'scale' | 'chord' | 'arpeggio' | 'triads' | 'caged' | 'interval'

export interface Overlay {
  kind: OverlayKind
  scale: ScaleId
  quality: QualityId
  /** Chord-chart string of the chosen voicing (chord overlay). */
  voicing: string
  triad: TriadQuality
  inversion: Inversion | 'all'
  set: StringSet
  caged: 'major' | 'minor'
  letter: CagedLetter | 'all'
  interval: Degree
}

export const DEFAULT_OVERLAY: Overlay = {
  kind: 'scale',
  scale: 'major',
  quality: 'maj',
  voicing: '',
  triad: 'maj',
  inversion: 'all',
  set: '4-3-2',
  caged: 'major',
  letter: 'all',
  interval: '5',
}

/** One marker per neck position (shapes overlap where they share notes). */
const unique = (notes: FretNote[]) => [...new Map(notes.map((n) => [`${n.string}:${n.fret}`, n])).values()]

/** The notes an overlay puts on the neck, and a short description of them. */
export function buildOverlay(
  root: string,
  o: Overlay,
  neck: NeckOptions,
): { notes: FretNote[]; text: string } {
  switch (o.kind) {
    case 'scale':
      return { notes: positions(scale(root, o.scale), neck), text: scaleName(root, o.scale) }
    case 'chord': {
      const all = voicings(root, o.quality, neck)
      const v = all.find((x) => chart(x, neck.capo ?? 0) === o.voicing) ?? all[0]
      const symbol = chord(root, o.quality).symbol
      return {
        notes: v?.notes ?? [],
        text: v ? `${symbol} voiced ${chart(v, neck.capo ?? 0)}` : `No ${symbol} voicing fits`,
      }
    }
    case 'arpeggio':
      return {
        notes: positions(chord(root, o.quality).notes, neck),
        text: `${root} ${QUALITIES[o.quality].name} arpeggio`,
      }
    case 'triads': {
      const invs = o.inversion === 'all' ? ([0, 1, 2] as const) : [o.inversion]
      const notes = invs.flatMap((inv) => triads(root, o.triad, inv, o.set, neck).flat())
      return { notes: unique(notes), text: `${root} ${QUALITIES[o.triad].name} triads on strings ${o.set}` }
    }
    case 'caged': {
      const shapes = cagedShapes(root, o.caged, neck).filter(
        (s) => o.letter === 'all' || s.letter === o.letter,
      )
      const which = o.letter === 'all' ? 'CAGED shapes' : `${o.letter} shape`
      return { notes: unique(shapes.flatMap((s) => s.notes)), text: `${root} ${o.caged} ${which}` }
    }
    case 'interval': {
      const other = Note.transpose(root, degreeToInterval(o.interval))
      const notes = [
        { note: root, degree: '1' },
        { note: other, degree: o.interval },
      ]
      return { notes: positions(notes, neck), text: `${root} and its ${o.interval} (${other})` }
    }
  }
}
