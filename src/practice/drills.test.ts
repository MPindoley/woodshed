import { describe, expect, it } from 'vitest'
import { drillName } from './drills'

describe('drillName', () => {
  it('names drills, their steps, solo cards and capstones', () => {
    expect(drillName('rhythm-gap')).toBe('Gap click')
    expect(drillName('ear-degree-name')).toBe('Drone degrees, named')
    expect(drillName('ear-call-sing')).toBe('Call and response, sung')
    expect(drillName('ear-sing-play')).toBe('Sing to fret')
    expect(drillName('solo-thirds')).toBe('Solo: Chord tones, 3rd on beat 1')
    expect(drillName('capstone-3')).toMatch(/^Capstone 3: /)
    expect(drillName('create')).toBe('Create')
    expect(drillName('rhythm-comp-ninth')).toBe('Comping: Ninth-chord funk')
    expect(drillName('something-new')).toBe('something-new')
  })

  it('names every step of a degree card', () => {
    expect(['name', 'sing', 'play'].map((s) => drillName(`review-degree-${s}`))).toEqual([
      'Degree cards, named',
      'Degree cards, sung',
      'Degree cards, played',
    ])
  })
})
