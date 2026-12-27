import { describe, expect, it } from 'vitest'
import { EAR_KEYS, earPool, earProgression, sameChord } from './ear-progressions'
import { seeded } from './phrases'

const label = (c: { degree: string; quality: string }) => c.degree + (c.quality === 'min' ? '-' : '')

describe('progression ear levels', () => {
  it('adds chords level by level', () => {
    expect(earPool(1).map(label)).toEqual(['1', '4', '5'])
    expect(earPool(2).map(label)).toEqual(['1', '4', '5', '6-'])
    expect(earPool(3).map(label)).toEqual(['1', '4', '5', '6-', '2-', '3-'])
    expect(earPool(4).map(label)).toEqual(['1', '4', '5', '6-', '2-', '3-', 'b7', 'b6', '4-'])
  })

  it('gives each chord the number key of its degree, and the two that would clash 8 and 9', () => {
    expect(earPool(4).map((c, i) => `${EAR_KEYS[i]} ${label(c)}`)).toEqual([
      '1 1',
      '4 4',
      '5 5',
      '6 6-',
      '2 2-',
      '3 3-',
      '7 b7',
      '8 b6',
      '9 4-',
    ])
  })

  it('makes four bars from the pool, starting on 1, with no chord twice in a row', () => {
    for (let level = 1; level <= 4; level++)
      for (let seed = 1; seed <= 30; seed++) {
        const p = earProgression(level, seeded(seed))
        expect(p).toHaveLength(4)
        expect(label(p[0]!)).toBe('1')
        p.forEach((c, i) => {
          expect(earPool(level).some((x) => sameChord(x, c))).toBe(true)
          if (i) expect(sameChord(c, p[i - 1]!)).toBe(false)
        })
      }
  })
})
