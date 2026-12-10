/**
 * Backing styles as one-bar step patterns (all original). `|` and spaces only group steps for reading.
 * Drums: X accent, x normal, g ghost, o open hat, . rest.
 * Bass (space-separated, one token per step): R root (or slash bass), 3 5 7 the chord's own, 6 major 6th,
 * 8 octave, L the 5th an octave down, A a half step below the next root, . hold, _ rest.
 * Keys: x stab, H hold until the next hit, . nothing.
 */
export interface Style {
  name: string
  /** Shown next to the tempo. */
  meter: string
  beats: number
  /** Grid steps per beat: 3 for 12/8, 6/8 and the shuffle, 4 for 16ths, 2 for 8ths. */
  steps: number
  /** How late every second step lands, as a fraction of a step. */
  swing: number
  bpm: number
  drums: Partial<Record<'kick' | 'snare' | 'hat' | 'rim', string>>
  bass: string
  keys: { sound: 'ep' | 'pad'; pattern: string }
}

export const STYLES = {
  slowBlues: {
    name: 'Slow blues 12/8',
    meter: '12/8',
    beats: 4,
    steps: 3,
    swing: 0,
    bpm: 56,
    drums: {
      kick: 'X.. ... x.. ..x',
      snare: '... X.. ... X..',
      hat: 'xgg xgg xgg xgg',
    },
    bass: 'R . . | 3 . 5 | 6 . . | 7 . A',
    keys: { sound: 'ep', pattern: 'H.. ... ..x .x.' },
  },
  shuffle: {
    name: 'Shuffle',
    meter: '4/4',
    beats: 4,
    steps: 3,
    swing: 0,
    bpm: 100,
    drums: {
      kick: 'X.. ... x.. ...',
      snare: '... X.. ... X..',
      hat: 'x.g x.g x.g x.g',
    },
    bass: 'R . 3 | 5 . 6 | 7 . 6 | 5 . 3',
    keys: { sound: 'ep', pattern: '... x.x ... x.x' },
  },
  funk: {
    name: 'Funk',
    meter: '4/4',
    beats: 4,
    steps: 4,
    swing: 0,
    bpm: 96,
    drums: {
      kick: 'X..x ...x ..x. ....',
      snare: '.... X..g .g.. X..g',
      hat: 'xgxg xgxg xgxg xgxo',
    },
    bass: 'R _ _ 8 | _ _ R _ | _ R 5 _ | 7 _ 8 A',
    keys: { sound: 'ep', pattern: '..x. ..x. .x.. x...' },
  },
  pop: {
    name: 'Worship/pop 4/4',
    meter: '4/4',
    beats: 4,
    steps: 2,
    swing: 0,
    bpm: 76,
    drums: {
      kick: 'X. .. x. .x',
      snare: '.. X. .. X.',
      hat: 'xg xg xg xg',
    },
    bass: 'R R | R R | R R | 5 A',
    keys: { sound: 'pad', pattern: 'H. .. .. ..' },
  },
  pop68: {
    name: 'Worship/pop 6/8',
    meter: '6/8',
    beats: 2,
    steps: 3,
    swing: 0,
    bpm: 60,
    drums: {
      kick: 'X.. ..x',
      snare: '... X..',
      hat: 'xgg xgg',
    },
    bass: 'R . . | 5 . .',
    keys: { sound: 'pad', pattern: 'H.. ...' },
  },
  ballad: {
    name: 'Ballad',
    meter: '4/4',
    beats: 4,
    steps: 2,
    swing: 0,
    bpm: 66,
    drums: {
      kick: 'X. .. .x ..',
      rim: '.. x. .. x.',
      hat: 'gg gg gg gg',
    },
    bass: 'R . | . . | 5 . | . .',
    keys: { sound: 'pad', pattern: 'H. .. .. ..' },
  },
  neoSoul: {
    name: 'Neo-soul',
    meter: '4/4',
    beats: 4,
    steps: 4,
    swing: 0.3,
    bpm: 80,
    drums: {
      kick: 'X..x .... ..x. .x..',
      snare: '.... X... .... X..g',
      hat: 'x.gx x.g. x.gx x.g.',
    },
    bass: 'R _ _ 5 | _ _ 8 _ | 7 _ _ 5 | _ 3 _ A',
    keys: { sound: 'ep', pattern: 'H... .... ..x. ....' },
  },
  country: {
    name: 'Country boom-chick',
    meter: '4/4',
    beats: 4,
    steps: 2,
    swing: 0,
    bpm: 112,
    drums: {
      kick: 'X. .. X. ..',
      snare: 'g. Xg g. Xg',
    },
    bass: 'R . | . . | L . | . .',
    keys: { sound: 'ep', pattern: '.. x. .. x.' },
  },
} satisfies Record<string, Style>

export type StyleId = keyof typeof STYLES
