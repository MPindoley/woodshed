import { describe, expect, it } from 'vitest'
import { intervalWords } from './intervalWords'

describe('intervalWords', () => {
  it('names chord tones in words', () => {
    expect(intervalWords('1')).toBe('root')
    expect(intervalWords('3')).toBe('major 3rd')
    expect(intervalWords('b3')).toBe('minor 3rd')
    expect(intervalWords('5')).toBe('perfect 5th')
    expect(intervalWords('b7')).toBe('minor 7th')
    expect(intervalWords('bb7')).toBe('diminished 7th')
  })

  it('names altered tones and extensions', () => {
    expect(intervalWords('b5')).toBe('diminished 5th')
    expect(intervalWords('#5')).toBe('augmented 5th')
    expect(intervalWords('#9')).toBe('augmented 9th')
    expect(intervalWords('b9')).toBe('minor 9th')
    expect(intervalWords('11')).toBe('perfect 11th')
    expect(intervalWords('#11')).toBe('augmented 11th')
    expect(intervalWords('13')).toBe('major 13th')
    expect(intervalWords('2')).toBe('major 2nd')
    expect(intervalWords('b2')).toBe('minor 2nd')
    expect(intervalWords('#4')).toBe('augmented 4th')
  })
})
