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

/**
 * A melody on the neck in a 5-fret window: the whole phrase moves by octaves to fit the most notes (keeping its
 * contour), then each note takes the spot in the window nearest the previous one. Null where a note has no spot.
 */
export function placePhrase(midis: number[], window: [number, number], opts: NeckOptions = {}) {
  const { tuning, frets, capo } = neck(opts)
  const spots = (midi: number) => {
    const out: { string: number; fret: number; midi: number }[] = []
    for (let string = 1; string <= tuning.strings.length; string++)
      for (let fret = capo; fret <= frets; fret++)
        if (midiAt(tuning, string, fret) === midi) out.push({ string, fret, midi })
    return out
  }
  const inside = (c: { fret: number }) => c.fret >= window[0] && c.fret <= window[1]
  const fits = (k: number) => midis.filter((m) => spots(m + k).some(inside)).length
  // Listed nearest first, so a tie keeps the smaller move.
  const shift = [0, -12, 12, -24, 24].reduce((best, k) => (fits(k) > fits(best) ? k : best), 0)
  const center = (window[0] + window[1]) / 2
  let prev: { string: number; fret: number } | undefined
  return midis.map((m) => {
    const all = spots(m + shift)
    const pool = all.some(inside) ? all.filter(inside) : all
    if (!pool.length) return null
    const cost = (c: { string: number; fret: number }) =>
      prev ? Math.abs(c.fret - prev.fret) + Math.abs(c.string - prev.string) : Math.abs(c.fret - center)
    prev = pool.reduce((a, b) => (cost(b) < cost(a) ? b : a))
    return prev as { string: number; fret: number; midi: number }
  })
}
