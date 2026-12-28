import { describe, expect, it } from 'vitest'
import { QUALITIES, type QualityId } from '../../theory/chords'
import { chordHeard, strumChroma } from './chords'
import { charted, strumSound } from './chords.fixture'
import { semitoneSpectrum, SPECTRUM_SIZE } from './voicing'

const RATE = 48000
const spectrum = semitoneSpectrum(SPECTRUM_SIZE, RATE)
/** The strum's spectrum as the mic's analyser takes it: 120 ms in. */
const hear = (midis: readonly number[], uneven = 3) =>
  spectrum(strumSound(midis, RATE, 0.12 + SPECTRUM_SIZE / RATE, uneven).subarray(Math.round(0.12 * RATE)))
const chord = (root: string, quality: QualityId) => ({ root, quality })
const others = (...cs: [string, QualityId][]) => cs.map(([r, q]) => chord(r, q))

describe('the notes behind a strum', () => {
  it('explains the overtones away: a low C alone is a C, not a C major chord', () => {
    const chroma = strumChroma(hear([48]))
    expect(chroma.indexOf(Math.max(...chroma))).toBe(0)
    expect(chroma[4]).toBeLessThan(0.15) // its 5th partial is an E
    expect(chroma[7]).toBeLessThan(0.15) // its 3rd partial is a G
  })
  it('leaves out what sounds under the guitar: the band’s bass', () => {
    const chroma = strumChroma(hear([33, 52, 55, 60]))
    expect(chroma[9]).toBeLessThan(0.25)
  })
  it('is all zeros for silence', () => {
    expect(strumChroma(new Array<number>(128).fill(0))).toEqual(new Array<number>(12).fill(0))
  })
})

/** Hand-written shapes: open, barre, shell, a triad up the neck, and one of each color. */
const SHAPES: [string, string, QualityId][] = [
  ['320003', 'G', 'maj'],
  ['133211', 'F', 'maj'],
  ['x32010', 'C', 'maj'],
  ['xx0232', 'D', 'maj'],
  ['xx5553', 'C', 'maj'],
  ['022000', 'E', 'min'],
  ['x02210', 'A', 'min'],
  ['x24432', 'B', 'min'],
  ['133111', 'F', 'min'],
  ['x02020', 'A', '7'],
  ['5x56xx', 'A', '7'], // a shell: 1 b7 3
  ['xx0212', 'D', '7'],
  ['x32000', 'C', 'maj7'],
  ['x02010', 'A', 'm7'],
  ['x3231x', 'C', '7'],
  ['x7678x', 'E', '7#9'],
  ['x3233x', 'C', '9'],
  ['xx0233', 'D', 'sus4'],
  ['xx0230', 'D', 'sus2'],
  ['xx0101', 'D', 'dim7'],
  ['x2323x', 'B', 'm7b5'],
  ['x32110', 'C', 'aug'],
]

describe('whether a strum is the chord asked for', () => {
  it.each(SHAPES)('hears %s as %s %s, evenly strummed or not', (shape, root, quality) => {
    for (const uneven of [0, 3])
      expect(chordHeard(hear(charted(shape), uneven), chord(root, quality))).toBe(true)
  })

  const MAJOR: QualityId[] = ['maj', '7', 'maj7']
  const MINOR: QualityId[] = ['min', 'm7']
  it.each(SHAPES.filter(([, , q]) => MAJOR.includes(q) || MINOR.includes(q)))(
    'never takes %s (%s %s) for the other third, or for the chord a fret or a 4th away',
    (shape, root, quality) => {
      const heard = hear(charted(shape))
      for (const q of MAJOR.includes(quality) ? MINOR : MAJOR)
        expect(chordHeard(heard, chord(root, q))).toBe(false)
      const up = {
        G: ['Ab', 'C'],
        F: ['Gb', 'Bb'],
        C: ['Db', 'F'],
        D: ['Eb', 'G'],
        E: ['F', 'A'],
        A: ['Bb', 'D'],
        B: ['C', 'E'],
      }
      for (const other of up[root as keyof typeof up])
        expect(chordHeard(heard, chord(other, quality))).toBe(false)
    },
  )

  it('tells a 7 from a maj7', () => {
    expect(chordHeard(hear(charted('x32000')), chord('C', '7'))).toBe(false)
    expect(chordHeard(hear(charted('x3231x')), chord('C', 'maj7'))).toBe(false)
  })
  it('takes the plainer chord for the richer one: C for C7, C7 for C9; and a 7th added to a triad', () => {
    expect(chordHeard(hear(charted('x32010')), chord('C', '7'))).toBe(true)
    expect(chordHeard(hear(charted('x3231x')), chord('C', '9'))).toBe(true)
    expect(chordHeard(hear(charted('x02020')), chord('A', 'maj'))).toBe(true)
  })
  it('keeps the chart’s chords that share two notes apart: 1 and 6-, 4 and 2-', () => {
    const [c, am] = [hear(charted('x32010')), hear(charted('x02210'))]
    expect(chordHeard(c, chord('A', 'min'), others(['C', 'maj']))).toBe(false)
    expect(chordHeard(am, chord('C', 'maj'), others(['A', 'min']))).toBe(false)
    expect(chordHeard(hear(charted('133211')), chord('D', 'min'), others(['F', 'maj']))).toBe(false)
    // C over Am7 has all of its notes but the root.
    expect(chordHeard(c, chord('A', 'm7'), others(['C', 'maj']))).toBe(false)
  })
  it('isn’t sure of a power chord, one note, the bass alone, or silence', () => {
    for (const q of ['maj', 'min', '7'] as const) {
      expect(chordHeard(hear([43, 50, 55]), chord('G', q))).toBe(false)
      expect(chordHeard(hear([55]), chord('G', q))).toBe(false)
      expect(chordHeard(hear([31]), chord('G', q))).toBe(false)
      expect(chordHeard(new Array<number>(128).fill(0), chord('G', q))).toBe(false)
    }
  })
  it('can hear every quality of the Chord Lab', () => {
    // Root position from C3, close: the formula itself.
    const semis: Record<string, number> = { '1': 0, b9: 1, '2': 2, '9': 2, '#9': 3, b3: 3, '3': 4, '4': 5, '11': 5, b5: 6, '5': 7, '#5': 8, '6': 9, '13': 9, bb7: 9, b7: 10, '7': 11 } // prettier-ignore
    for (const q of Object.keys(QUALITIES) as QualityId[]) {
      const midis = QUALITIES[q].formula.map(
        (d) => 48 + semis[d]! + (parseInt(d.replace(/\D/g, '')) > 7 ? 12 : 0),
      )
      expect([q, chordHeard(hear(midis), chord('C', q))]).toEqual([q, true])
    }
  })
})
