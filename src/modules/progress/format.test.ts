import { describe, expect, it } from 'vitest'
import { drillName, signedMs } from './format'

describe('drillName', () => {
  it('names drills, solo cards and capstones in words', () => {
    expect(drillName('rhythm-gap')).toBe('Gap click')
    expect(drillName('solo-thirds')).toBe('Solo: Chord tones, 3rd on beat 1')
    expect(drillName('capstone-3')).toMatch(/^Capstone 3: /)
    expect(drillName('something-new')).toBe('something-new')
  })

  it('signs a timing offset: − early, + late', () => {
    expect([signedMs(12.4), signedMs(-8), signedMs(0)]).toEqual(['+12 ms', '−8 ms', '0 ms'])
  })
})
