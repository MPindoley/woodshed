import { describe, expect, it } from 'vitest'
import { capoOptions, shapeKey } from './capo'

describe('capo helper', () => {
  it('names the shapes you play behind a capo, spelled like the keys list', () => {
    expect(shapeKey('Bb', 3)).toBe('G')
    expect(shapeKey('E', 1)).toBe('Eb')
    expect(shapeKey('A', 0)).toBe('A')
    expect(shapeKey('B', 2, 'minor')).toBe('A')
    expect(shapeKey('F', 1, 'minor')).toBe('E')
  })

  it('lists the capo spots that land on open-shape keys', () => {
    expect(capoOptions('Bb')).toEqual([
      { capo: 1, shapes: 'A' },
      { capo: 3, shapes: 'G' },
      { capo: 6, shapes: 'E' },
    ])
    expect(capoOptions('C')).toEqual([
      { capo: 0, shapes: 'C' },
      { capo: 3, shapes: 'A' },
      { capo: 5, shapes: 'G' },
    ])
    expect(capoOptions('C', 'minor')).toEqual([{ capo: 3, shapes: 'A' }])
  })
})
