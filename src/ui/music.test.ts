import { describe, expect, it } from 'vitest'
import { music } from './music'

describe('music', () => {
  it('sets note names with real accidentals', () => {
    expect(music('Bb')).toBe('B♭')
    expect(music('F#')).toBe('F♯')
    expect(music('Bbb')).toBe('B♭♭')
    expect(music('F##')).toBe('F♯♯')
    expect(music('C')).toBe('C')
  })

  it('sets degrees and chord symbols', () => {
    expect(music('b3')).toBe('♭3')
    expect(music('#11')).toBe('♯11')
    expect(music('bb7')).toBe('♭♭7')
    expect(music('F#m7b5')).toBe('F♯m7♭5')
    expect(music('E7#9')).toBe('E7♯9')
    expect(music('Bbmaj7/D')).toBe('B♭maj7/D')
    expect(music('1 b3 5 b7 9 #11 13')).toBe('1 ♭3 5 ♭7 9 ♯11 13')
  })

  it('sets Nashville and Roman numerals', () => {
    expect(music('b7')).toBe('♭7')
    expect(music('bVII')).toBe('♭VII')
    expect(music('V/V')).toBe('V/V')
    expect(music('bII7 bVIImaj7 #iv°7 V7/bVII')).toBe('♭II7 ♭VIImaj7 ♯iv°7 V7/♭VII')
  })

  it('leaves words alone', () => {
    expect(music('bass and drums')).toBe('bass and drums')
    expect(music('Bb major, sub b9')).toBe('B♭ major, sub ♭9')
    expect(music('Embellish')).toBe('Embellish')
    expect(music('a bit of bias')).toBe('a bit of bias')
    expect(music('Db Ab Eb')).toBe('D♭ A♭ E♭')
  })
})
