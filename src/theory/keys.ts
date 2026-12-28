// Key signatures (unit 1.3): the fifteen major keys and the sharps or flats each one is written with.
const SHARPS = ['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#']
const FLATS = ['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb']
const BY_FIFTHS = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']

/** Every major key with its signature, from seven flats to seven sharps. */
export const KEY_SIGNATURES = BY_FIFTHS.map((tonic, i) => ({
  tonic,
  accidentals: i < 7 ? FLATS.slice(0, 7 - i) : SHARPS.slice(0, i - 7),
}))

/** A major key's sharps or flats, in the order they are written. */
export const signatureOf = (tonic: string) => KEY_SIGNATURES.find((k) => k.tonic === tonic)!.accidentals
