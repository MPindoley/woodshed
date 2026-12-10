import { describe, expect, it } from 'vitest'
import { triads } from './triads'
import { closest, motion, voiceLead } from './voice-leading'

const frets = (v: { fret: number }[]) => v.map((n) => n.fret).join('-')

describe('voice leading', () => {
  const gRoot = triads('G', 'maj', 0, '2-3-4').find((v) => frets(v) === '5-4-3')!

  it('G C D on strings 2-3-4 from 5-4-3 moves to 5-5-5, then 7-7-7', () => {
    const path = voiceLead(
      [
        { root: 'G', quality: 'maj' },
        { root: 'C', quality: 'maj' },
        { root: 'D', quality: 'maj' },
      ],
      '2-3-4',
      gRoot,
    )
    expect(path.map(frets)).toEqual(['5-4-3', '5-5-5', '7-7-7'])
  })

  it('reports semitones per voice and the common tones', () => {
    const c = triads('C', 'maj', 2, '2-3-4')[0]!
    expect(motion(gRoot, c)).toEqual({ moves: [0, 1, 2], total: 3, largest: 2, common: ['G'] })
  })

  it('C to Am keeps C and E', () => {
    const c = triads('C', 'maj', 0, '1-2-3')[0]!
    const am = [0, 1, 2].flatMap((inv) => triads('A', 'min', inv as 0 | 1 | 2, '1-2-3'))
    const best = closest(c, am)
    expect(frets(best)).toBe('5-5-5')
    expect(motion(c, best).common).toEqual(['C', 'E'])
  })

  it('pairs voices by pitch when the string sets differ', () => {
    const high = triads('C', 'maj', 0, '1-2-3')[0]!
    const low = triads('C', 'maj', 2, '2-3-4')[0]!
    expect(motion(high, low).moves).toEqual([-5, -4, -3])
  })

  it('starts from the lowest voicing when no start is given', () => {
    const [first] = voiceLead([{ root: 'G', quality: 'maj' }], '2-3-4')
    expect(frets(first!)).toBe('0-0-0')
  })
})
