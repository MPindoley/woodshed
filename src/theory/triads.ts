import { Note } from 'tonal'
import { chord, type QualityId } from './chords'
import { midiAt, neck, type NeckOptions } from './fretboard'
import { chordsInScale } from './scales'
import type { FretNote, Key } from './types'

/** Adjacent string sets, named and listed from the low (bass) string to the high one. */
export const STRING_SETS = {
  '3-2-1': [3, 2, 1],
  '4-3-2': [4, 3, 2],
  '5-4-3': [5, 4, 3],
  '6-5-4': [6, 5, 4],
} as const

export type StringSet = keyof typeof STRING_SETS
export type Inversion = 0 | 1 | 2
export const TRIAD_QUALITIES = ['maj', 'min', 'dim', 'aug'] as const satisfies QualityId[]
export type TriadQuality = (typeof TRIAD_QUALITIES)[number]

/** Close-position triads on one string set, bass on the lowest string, every place they fit on the neck. */
export function triads(
  root: string,
  quality: TriadQuality,
  inversion: Inversion,
  set: StringSet,
  opts: NeckOptions = {},
): FretNote[][] {
  const { tuning, frets, capo } = neck(opts)
  const tones = chord(root, quality).notes
  const order = [...tones.slice(inversion), ...tones.slice(0, inversion)]
  const strings = STRING_SETS[set]
  const out: FretNote[][] = []
  for (let fret = capo; fret <= frets; fret++) {
    let midi = midiAt(tuning, strings[0], fret)
    if (midi % 12 !== Note.chroma(order[0]!.note)) continue
    const voicing: FretNote[] = [{ string: strings[0], fret, midi, ...order[0]! }]
    for (let i = 1; i < 3; i++) {
      // Next chord tone above the previous one, so the triad stays inside an octave.
      midi += (((Note.chroma(order[i]!.note)! - midi) % 12) + 12) % 12 || 12
      const f = midi - midiAt(tuning, strings[i]!, 0)
      if (f < capo || f > frets) break
      voicing.push({ string: strings[i]!, fret: f, midi, ...order[i]! })
    }
    if (voicing.length === 3) out.push(voicing)
  }
  return out
}

/** A key's diatonic triads in order up one string set: each the lowest voicing whose bass is above the last. */
export function climb(key: Key, set: StringSet, inversion: Inversion, opts: NeckOptions = {}): FretNote[][] {
  const id = key.mode === 'major' ? 'major' : 'natural-minor'
  const out: FretNote[][] = []
  for (const c of chordsInScale(key.tonic, id)) {
    const floor = out.at(-1)?.[0]!.midi ?? -Infinity
    const next = triads(c.root, c.quality as TriadQuality, inversion, set, opts).find(
      (v) => v[0]!.midi > floor,
    )
    if (!next) break
    out.push(next)
  }
  return out
}
