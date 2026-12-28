import { describe, expect, it } from 'vitest'
import type { LickNote } from '../theory/licks'
import { judgeHits, judgeNotes, lineResult } from './line'

/** Four quarter notes a bar at 60 bpm: a 16th is 0.25 s. */
const line = (midis: number[], dur = 4): LickNote[] =>
  midis.map((midi, i) => ({ string: 1, fret: 0, midi, note: 'C', degree: '1', at: dur * i, dur, tech: [] }))
const run = { t0: 10, sec: 0.25 }
const played = (midis: number[], ms: number[] = []) =>
  midis.map((midi, i) => ({ midi, start: 10 + i + (ms[i] ?? 0) / 1000 }))

describe('judgeNotes', () => {
  it('counts the notes heard in their places, and how far off each was', () => {
    const j = judgeNotes(line([60, 62, 64, 65]), run, played([60, 62, 64, 65], [0, 20, -10, 50]))
    expect(j.right).toEqual([true, true, true, true])
    expect(j.offsets.map(Math.round)).toEqual([0, 20, -10, 50])
  })
  it('leaves out a wrong note and one that came in another note’s place', () => {
    expect(judgeNotes(line([60, 62, 64, 65]), run, played([60, 61, 64, 65])).right).toEqual([
      true,
      false,
      true,
      true,
    ])
    expect(judgeNotes(line([60, 62]), run, played([62, 60])).right).toEqual([false, false])
  })
  it('hears one played note as one written note', () => {
    expect(judgeNotes(line([60, 60], 1), run, [{ midi: 60, start: 10.12 }]).right).toEqual([true, false])
  })
  it('asks a double stop for either of its notes', () => {
    const two = [...line([60]), { ...line([64])[0]!, string: 2 }]
    expect(judgeNotes(two, run, [{ midi: 64, start: 10 }]).right).toEqual([true])
  })
})

describe('judgeHits', () => {
  it('matches pick attacks to the written hits and counts those in the rests', () => {
    const j = judgeHits(line([59, 59, 59, 59]), run, [10, 11.02, 11.5, 12, 13.3])
    expect(j.right).toEqual([true, true, true, false])
    expect(j.offsets.map(Math.round)).toEqual([0, 20, 0])
    expect(j.strays).toBe(2)
  })
})

describe('lineResult', () => {
  const j = (right: number, of: number, late = 0, strays = 0) => ({
    right: Array.from({ length: of }, (_, i) => i < right),
    offsets: Array.from({ length: right }, (_, i) => (i < late ? 60 : 5)),
    strays,
  })
  it('passes enough right notes, most of them on time', () => {
    expect(lineResult(j(20, 20), { notes: 1, time: 0.8 }, true)).toMatchObject({ pass: true })
    expect(lineResult(j(19, 20), { notes: 1, time: 0.8 }, true)).toMatchObject({ pass: false, work: 'notes' })
    expect(lineResult(j(20, 20, 5), { notes: 1, time: 0.8 }, true)).toMatchObject({
      pass: false,
      work: 'time',
    })
  })
  it('needs calibration before it times anything', () => {
    expect(lineResult(j(20, 20), { notes: 1, time: 0.8 }, false)).toMatchObject({
      pass: false,
      work: 'calibrate',
    })
    expect(lineResult(j(18, 20), { notes: 0.9 }, false)).toMatchObject({ pass: true })
  })
  it('wants the rests kept clear where the mark says so', () => {
    const rhythm = { notes: 0.8, time: 0.8, rests: true }
    expect(lineResult(j(20, 20, 0, 4), rhythm, true)).toMatchObject({ pass: false, work: 'rests' })
    expect(lineResult(j(20, 20, 0, 2), rhythm, true).pass).toBe(true)
    // A re-picked or ringing note between the notes of a scale is no rest played over.
    expect(lineResult(j(20, 20, 0, 4), { notes: 1, time: 0.8 }, true).pass).toBe(true)
  })
  it('passes nothing on silence', () => {
    expect(lineResult(j(0, 0), { notes: 0 }, true).pass).toBe(false)
    expect(lineResult(j(0, 20), { notes: 0 }, true).pass).toBe(false)
  })
})
