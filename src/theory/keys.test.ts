import { describe, expect, it } from 'vitest'
import { KEY_SIGNATURES, signatureOf } from './keys'
import { MAJOR_KEYS, scale } from './scales'

describe('key signatures', () => {
  it('are the fifteen major keys, from seven flats to seven sharps', () => {
    expect(KEY_SIGNATURES.map((k) => k.tonic).join(' ')).toBe('Cb Gb Db Ab Eb Bb F C G D A E B F# C#')
  })
  it('name their sharps or flats in the order they are written', () => {
    expect(signatureOf('C')).toEqual([])
    expect(signatureOf('G')).toEqual(['F#'])
    expect(signatureOf('A')).toEqual(['F#', 'C#', 'G#'])
    expect(signatureOf('F')).toEqual(['Bb'])
    expect(signatureOf('Eb')).toEqual(['Bb', 'Eb', 'Ab'])
    expect(signatureOf('C#')).toEqual(['F#', 'C#', 'G#', 'D#', 'A#', 'E#', 'B#'])
    expect(signatureOf('Cb')).toEqual(['Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb', 'Fb'])
  })
  it('hold exactly the scale’s own accidentals', () => {
    for (const key of MAJOR_KEYS)
      expect([...signatureOf(key)].sort()).toEqual(
        scale(key, 'major')
          .map((n) => n.note)
          .filter((n) => n.length > 1)
          .sort(),
      )
  })
})
