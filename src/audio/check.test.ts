import { describe, expect, it } from 'vitest'
import { checkNote, checkStrum, heardName, spelledWithOctave } from './check'

// C major root position on strings 3-4-5, and the same shape an octave up.
const low = [
  { note: 'C', midi: 48 },
  { note: 'E', midi: 52 },
  { note: 'G', midi: 55 },
]
const high = low.map((n) => ({ ...n, midi: n.midi + 12 }))
const heard = (midi: number, cents = 0) => ({ midi, cents })

describe('arpeggio check (the mic can pass, never fail)', () => {
  it('counts each right note once, in any order, and passes when one voicing is complete', () => {
    let s = checkNote(heard(52), [low, high], [])
    expect(s).toMatchObject({ pass: false, message: 'Heard E3 (1 of 3)' })
    s = checkNote(heard(52, 5), [low, high], s.got)
    expect(s.message).toBe('Heard E3 (1 of 3)')
    s = checkNote(heard(48, -8), [low, high], s.got)
    s = checkNote(heard(55), [low, high], s.got)
    expect(s).toMatchObject({ pass: true, message: 'Heard it' })
  })

  it('names the wrong note and the expected one, without calling it wrong', () => {
    const s = checkNote(heard(50), [low, high], [])
    expect(s).toMatchObject({ pass: false, message: 'Heard D3, expected C3 E3 G3', got: [] })
  })

  it('says how far out of tune a right note is', () => {
    expect(checkNote(heard(55, 32), [low], []).message).toBe('Right note, 32¢ sharp')
    expect(checkNote(heard(55, -25), [low], []).message).toBe('Right note, 25¢ flat')
  })

  it('spells octaves from the spelled name: B#3 and Cb4 are MIDI 60 and 59', () => {
    expect(spelledWithOctave('B#', 60)).toBe('B#3')
    expect(spelledWithOctave('Cb', 59)).toBe('Cb4')
    expect(spelledWithOctave('Bbb', 57)).toBe('Bbb3')
  })
})

describe('a heard note is named for what is on show', () => {
  const key = (tonic: string) => [{ note: tonic, degree: '1' }]
  it('is a degree of the key: Bb in F, F# in D, Eb in C', () => {
    expect(heardName(70, key('F'))).toBe('Bb4')
    expect(heardName(66, key('D'))).toBe('F#4')
    expect(heardName(63, key('C'))).toBe('Eb4')
    expect(heardName(61, key('D'))).toBe('C#4')
  })
  it('is a note of the chord as the chord spells it, else a degree of its root', () => {
    const cdim7 = [
      { note: 'Eb', degree: 'b3' },
      { note: 'Gb', degree: 'b5' },
      { note: 'Bbb', degree: 'bb7' },
      { note: 'C', degree: '1' },
    ]
    expect(heardName(66, cdim7)).toBe('Gb4')
    expect(heardName(69, cdim7)).toBe('Bbb4')
    expect(heardName(58, cdim7)).toBe('Bb3')
  })
  it('reads as the plain note where the degree alone would need a double accidental', () => {
    expect(heardName(69, key('Db'))).toBe('A4') // the b6 of Db, not Bbb
  })
  it('falls back to sharps with no key', () => {
    expect(heardName(70)).toBe('A#4')
    expect(heardName(63, [{ note: 'C' }])).toBe('D#4')
  })
  it('takes flats with no key when a flat was asked for', () => {
    expect(heardName(70, [{ note: 'Bb' }])).toBe('Bb4')
    expect(heardName(68, [{ note: 'Bb' }])).toBe('Ab4')
    expect(heardName(68, [{ note: 'A#' }])).toBe('G#4')
    expect(checkNote(heard(56), [[{ note: 'Bb', midi: 58 }]], []).message).toBe('Heard Ab3, expected Bb3')
  })
  it('names a wrong note in a check for the chord asked', () => {
    const ebMajor = [
      { note: 'G', midi: 55, degree: '3' },
      { note: 'Bb', midi: 58, degree: '5' },
      { note: 'Eb', midi: 63, degree: '1' },
    ]
    expect(checkNote(heard(56), [ebMajor], []).message).toBe('Heard Ab3, expected G3 Bb3 Eb4')
    expect(checkNote(heard(51), [ebMajor], []).message).toBe('Heard Eb3, expected G3 Bb3 Eb4')
  })
})

describe('strum check', () => {
  it('passes a strong match and is unsure otherwise', () => {
    const semis = new Array<number>(128).fill(0)
    for (const m of [48, 52, 55]) semis[m] = 1
    expect(checkStrum(semis, [low, high])).toMatchObject({ pass: true, message: 'Heard it' })
    expect(checkStrum(new Array<number>(128).fill(0), [low])).toMatchObject({
      pass: false,
      message: 'Not sure, try again',
    })
  })
})
