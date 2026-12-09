/** Spelled degree relative to a reference root: '1', 'b3', '#11', 'bb7'. */
export type Degree = string

export type IntervalRole =
  'root' | 'third' | 'fifth' | 'seventh' | 'ninth' | 'eleventh' | 'thirteenth' | 'altered'

/** A pitch class spelled for its context (key or chord), with its degree from the reference root. */
export interface SpelledNote {
  note: string
  degree: Degree
}

export interface Tuning {
  id: string
  name: string
  /** Open-string notes from low (string 6) to high (string 1), e.g. E2 … E4. */
  strings: readonly string[]
}

/** A note on the neck. String 1 is high E. Frets are absolute (capo not subtracted). */
export interface FretNote extends SpelledNote {
  string: number
  fret: number
  midi: number
}

export interface Key {
  tonic: string
  mode: 'major' | 'minor'
}
