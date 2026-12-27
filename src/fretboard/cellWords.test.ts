import { describe, expect, it } from 'vitest'
import type { FretNote } from '../theory/types'
import { cellWords } from './cellWords'

const note = (string: number, fret: number, name: string, degree: string) =>
  ({ string, fret, note: name, degree, midi: 0 }) as FretNote
const cMinor = [note(3, 5, 'C', '1'), note(4, 5, 'G', '5'), note(5, 6, 'Eb', 'b3')]

describe('cellWords', () => {
  it('says the note as the shape spells it, where it is, its degree and that it is in the shape', () => {
    expect(cellWords({ string: 5, fret: 6 }, 'D#', cMinor)).toBe(
      'E♭, string 5, fret 6, minor 3rd, in the shape',
    )
    expect(cellWords({ string: 3, fret: 5 }, 'C', cMinor)).toBe('C, string 3, fret 5, root, in the shape')
  })

  it('says when a note is outside the shape', () => {
    expect(cellWords({ string: 1, fret: 2 }, 'F#', cMinor)).toBe('F♯, string 1, fret 2, not in the shape')
  })

  it('gives a faded note its degree, but not as part of the shape', () => {
    expect(cellWords({ string: 1, fret: 6 }, 'A#', cMinor, [note(1, 6, 'Bb', 'b7')])).toBe(
      'B♭, string 1, fret 6, minor 7th, not in the shape',
    )
  })

  it('counts frets from the capo and calls the note there open', () => {
    expect(cellWords({ string: 3, fret: 5 }, 'C', cMinor, [], 3)).toContain('string 3, fret 2,')
    expect(cellWords({ string: 6, fret: 0 }, 'E', cMinor)).toBe('E, string 6, open, not in the shape')
  })

  it('says only the note and the place on a neck that shows no notes', () => {
    expect(cellWords({ string: 5, fret: 6 }, 'D#', [])).toBe('D♯, string 5, fret 6')
  })
})
