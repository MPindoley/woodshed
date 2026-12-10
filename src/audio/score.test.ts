import { describe, expect, it } from 'vitest'
import { describeScore, scoreAnswer } from './score'

describe('answer scoring', () => {
  const expected = [
    { midi: 57, at: 10 },
    { midi: 60, at: 10.5 },
    { midi: 62, at: 11 },
    { midi: 64, at: 11.5 },
  ]

  it('matches each note to the nearest heard note in time, any octave, after latency', () => {
    const heard = [
      { midi: 69, t: 10.03 }, // an octave up: still right
      { midi: 60, t: 10.56 },
      { midi: 63, t: 11.02 }, // wrong note
    ]
    const s = scoreAnswer(expected, heard, { latency: 0.02, band: 0.03 })
    expect(s.notes).toEqual([
      { midi: 57, pitch: true, ms: 10 },
      { midi: 60, pitch: true, ms: 40 },
      { midi: 62, pitch: false, ms: 0 },
      { midi: 64, pitch: null, ms: null },
    ])
    expect(s.pitch).toBe(2)
    expect(s.onTime).toBe(2)
    expect(describeScore(s)).toBe('2 of 4 notes · 2 on time · average 17 ms late')
  })

  it('uses each heard note once and ignores notes out of reach', () => {
    const s = scoreAnswer(expected.slice(0, 2), [{ midi: 57, t: 10.2 }], { reach: 0.25 })
    expect(s.notes.map((n) => n.ms)).toEqual([200, null])
    expect(scoreAnswer(expected.slice(0, 1), [{ midi: 57, t: 10.4 }]).notes[0]!.pitch).toBeNull()
  })

  it('says when nothing was heard', () => {
    expect(describeScore(scoreAnswer(expected, []))).toBe('Nothing heard')
  })
})
