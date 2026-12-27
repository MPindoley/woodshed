import { describe, expect, it } from 'vitest'
import { drillName } from './drills'

describe('drillName', () => {
  it('names drills, their steps, solo cards and capstones', () => {
    expect(drillName('rhythm-gap')).toBe('Gap click')
    expect(drillName('ear-degree-name')).toBe('Drone degrees, named')
    expect(drillName('ear-call-sing')).toBe('Call and response, sung')
    expect(drillName('ear-sing-play')).toBe('Sing to fret')
    expect(drillName('solo-thirds')).toBe('Solo: Chord tones, 3rd on beat 1')
    expect(drillName('capstone-3')).toBe('Capstone: Slow blues in A, 3 choruses')
    expect(drillName('create')).toBe('Create')
    expect(drillName('rhythm-comp-ninth')).toBe('Comping: Ninth-chord funk')
    expect(drillName('something-new')).toBe('something-new')
  })

  it('names lick steps, lick cards and technique drills', () => {
    expect(drillName('lick-flat-seven-bend-slow')).toBe('Lick: Bend the flat 7 up to the root, slow')
    expect(drillName('lick-flat-seven-bend-positions')).toBe(
      'Lick: Bend the flat 7 up to the root, three positions',
    )
    expect(drillName('lick-flat-seven-bend-keys')).toBe('Lick: Bend the flat 7 up to the root, three keys')
    expect(drillName('lick-flat-seven-bend-solo')).toBe('Lick: Bend the flat 7 up to the root, in a solo')
    expect(drillName('lick-flat-seven-bend-variation')).toBe(
      'Lick: Bend the flat 7 up to the root, a variation',
    )
    expect(drillName('lick-flat-seven-bend-')).toBe('Lick: Bend the flat 7 up to the root')
    expect(drillName('lick-flat-seven-bend-burst')).toBe('Lick: Bend the flat 7 up to the root, burst')
    expect(drillName('lick-own-1766400000000-keys')).toBe('Lick: your own lick, three keys')
    expect(drillName('review-lick')).toBe('Lick cards')
    expect(drillName('tech-bend')).toBe('Technique: Bends')
    expect(drillName('tech-travis')).toBe('Technique: Travis picking')
  })

  it('names every step of a degree card', () => {
    expect(['name', 'sing', 'play'].map((s) => drillName(`review-degree-${s}`))).toEqual([
      'Degree cards, named',
      'Degree cards, sung',
      'Degree cards, played',
    ])
  })
})
