import { describe, expect, it } from 'vitest'
import { parseBars, realize } from './numbers'
import { PROGRESSIONS } from './progressions'

describe('progression library', () => {
  it('every entry parses', () => {
    for (const p of PROGRESSIONS) expect(parseBars(p.text).length, p.name).toBeGreaterThan(0)
  })

  it('spells the blues and the secondary dominants in a key', () => {
    const symbols = (name: string, tonic: string) =>
      realize(parseBars(PROGRESSIONS.find((p) => p.name === name)!.text).flat(), tonic).map((c) => c.symbol)
    expect(symbols('12-bar blues', 'A').slice(0, 5)).toEqual(['A7', 'D7', 'A7', 'A7', 'D7'])
    expect(symbols('Secondary dominants', 'C')).toEqual(['C', 'E7', 'Am', 'C7', 'F', 'D7', 'G7', 'C'])
    expect(symbols('Borrowed b6 b7', 'G')).toEqual(['G', 'Eb', 'F', 'G'])
  })
})
