import { describe, expect, it } from 'vitest'
import { checkNote, checkStrum, spelledWithOctave } from './check'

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
