import { Note } from 'tonal'
import type { FretNote, SpelledNote, Tuning } from './types'

const tuning = (id: string, name: string, strings: string): Tuning => ({
  id,
  name,
  strings: strings.split(' '),
})

export const TUNINGS = {
  standard: tuning('standard', 'Standard', 'E2 A2 D3 G3 B3 E4'),
  'half-step-down': tuning('half-step-down', 'Half step down', 'Eb2 Ab2 Db3 Gb3 Bb3 Eb4'),
  'drop-d': tuning('drop-d', 'Drop D', 'D2 A2 D3 G3 B3 E4'),
  dadgad: tuning('dadgad', 'DADGAD', 'D2 A2 D3 G3 A3 D4'),
  'open-g': tuning('open-g', 'Open G', 'D2 G2 D3 G3 B3 D4'),
} satisfies Record<string, Tuning>

export interface NeckOptions {
  tuning?: Tuning
  /** Highest fret: 22 by default, 24 as an option. */
  frets?: number
  /** Frets below the capo are unreachable. */
  capo?: number
}

export const neck = ({ tuning = TUNINGS.standard, frets = 22, capo = 0 }: NeckOptions = {}) => ({
  tuning,
  frets,
  capo,
})

/** MIDI number at a fret. String 1 is the highest-pitched string. */
export function midiAt(t: Tuning, string: number, fret: number): number {
  return Note.midi(t.strings[t.strings.length - string]!)! + fret
}

/** The string whose open note is nearest a (fractional) MIDI pitch: the tuner's guess at what is being tuned. */
export function nearestString(t: Tuning, midi: number): number {
  let best = 1
  for (let s = 2; s <= t.strings.length; s++) {
    if (Math.abs(midiAt(t, s, 0) - midi) < Math.abs(midiAt(t, best, 0) - midi)) best = s
  }
  return best
}

/** Every place on the neck where these notes sound, keeping each note's spelling and degree. */
export function positions(notes: SpelledNote[], opts: NeckOptions = {}): FretNote[] {
  const { tuning, frets, capo } = neck(opts)
  const out: FretNote[] = []
  for (let string = 1; string <= tuning.strings.length; string++) {
    for (let fret = capo; fret <= frets; fret++) {
      const midi = midiAt(tuning, string, fret)
      const hit = notes.find((n) => Note.chroma(n.note) === midi % 12)
      if (hit) out.push({ string, fret, midi, ...hit })
    }
  }
  return out
}
