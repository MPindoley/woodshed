import { describe, expect, it } from 'vitest'
import { QUALITIES, type QualityId } from '../../../theory/chords'
import { chordOf, readChordName } from './chord-name'

const read = (name: string) => {
  const c = readChordName(name)
  return c && c !== 'none' ? `${c.root} ${c.quality}${c.bass ? `/${c.bass}` : ''}` : c
}

describe('readChordName', () => {
  it('reads every quality by its own symbol, exactly', () => {
    for (const q of Object.keys(QUALITIES) as QualityId[])
      expect(readChordName(`Bb${QUALITIES[q].symbol}`), q).toEqual({ root: 'Bb', quality: q })
  })
  it('reads the other ways files write them', () => {
    const same: Record<string, string> = {
      Gmaj: 'G maj',
      'F#min': 'F# min',
      'A-': 'A min',
      'A-7': 'A m7',
      Emi7: 'E m7',
      CM7: 'C maj7',
      Cma7: 'C maj7',
      'C△7': 'C maj7',
      CΔ: 'C maj7',
      C7M: 'C maj7',
      'B♭7': 'Bb 7',
      'F♯m7(♭5)': 'F# m7b5',
      'F#m7-5': 'F# m7b5',
      Bø7: 'B m7b5',
      'B⍉': 'B m7b5',
      'B°7': 'B dim7',
      Bo: 'B dim',
      'B○': 'B dim',
      'C+': 'C aug',
      Dsus: 'D sus4',
      D4: 'D sus4',
      Cadd2: 'C add9',
      'C(add9)': 'C add9',
      C2: 'C add9',
      Fmaj6: 'F 6',
      'E7(#9)': 'E 7#9',
      'E7+9': 'E 7#9',
      'E7-9': 'E 7b9',
    }
    for (const [name, chord] of Object.entries(same)) {
      expect(read(name), name).toBe(chord)
      expect(readChordName(name), name).not.toHaveProperty('simpler')
    }
  })
  it('reads a slash bass, and 6/9 as no slash at all', () => {
    expect(read('D/F#')).toBe('D maj/F#')
    expect(read(' Am7 / G ')).toBe('A m7/G')
    expect(readChordName('C6/9')).toEqual({ root: 'C', quality: '6', simpler: true })
    expect(read('C6/9/E')).toBe('C 6/E')
  })
  it('takes the nearest simpler chord, and says so', () => {
    const simpler: Record<string, string> = {
      Am6: 'A min',
      'Am(maj7)': 'A min',
      Am11: 'A m9',
      D7sus4: 'D sus4',
      D9sus: 'D sus4',
      G7sus2: 'G sus2',
      'G7#11': 'G 7',
      'G7(b9,b13)': 'G 7b9',
      'G7#5': 'G aug',
      'G+7': 'G aug',
      Fmaj13: 'F maj9',
      'Fmaj7#11': 'F maj7',
      Cadd11: 'C maj',
    }
    for (const [name, chord] of Object.entries(simpler)) {
      expect(read(name), name).toBe(chord)
      expect(readChordName(name), name).toHaveProperty('simpler', true)
    }
  })
  it('knows the band sitting out', () => {
    for (const name of ['N.C.', 'NC', 'n.c.', 'CN.C.', 'Cnone']) expect(readChordName(name)).toBe('none')
  })
  it('leaves alone what it can’t read: a power chord has no 3rd to go by', () => {
    for (const name of ['A5', 'Cpower', 'Riff 1', 'let ring', 'H7', 'C no3', 'Fr⁺⁶', ''])
      expect(readChordName(name), name).toBeNull()
  })
})

describe('chordOf', () => {
  const count = (name: string, tonic: string, mode: 'major' | 'minor' = 'major') => {
    const c = readChordName(name)
    if (!c || c === 'none') throw new Error(name)
    const { degree, bass } = chordOf(c, { tonic, mode }, 0)
    return bass ? `${degree}/${bass}` : degree
  }
  it('counts from the key', () => {
    expect(chordOf({ root: 'D', quality: '7', bass: 'F#' }, { tonic: 'G', mode: 'major' }, 960)).toEqual({
      degree: '5',
      quality: '7',
      bass: '7',
      at: 960,
    })
    expect(count('F', 'G')).toBe('b7')
    expect(count('C', 'A', 'minor')).toBe('b3')
    expect(count('G#dim', 'A', 'minor')).toBe('7')
  })
  it('reads a root spelled for another key as the key’s own', () => {
    expect(count('C#m', 'Ab')).toBe('4')
    expect(count('A#', 'F')).toBe('4')
    expect(count('D#', 'C')).toBe('b3')
    expect(count('Db', 'E')).toBe('6')
    expect(count('Eb/A#', 'Eb')).toBe('1/5')
  })
  it('keeps a passing diminished chord on its sharp, and both names of the tritone', () => {
    expect(count('G#dim7', 'G')).toBe('#1')
    expect(count('F#dim', 'C')).toBe('#4')
    expect(count('Gb', 'C')).toBe('b5')
  })
})
