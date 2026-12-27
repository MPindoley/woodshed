import { describe, expect, it } from 'vitest'
import { breathless, bestMoment, changes, landings, place, placeNotes, readout, type Take } from './take'
import { barsOf, chartOf, n, popTake } from './take.fixture'

/** The 12-bar blues in A, shuffle feel (triplets), 120 bpm. */
const bluesTake = (notes: Take['notes']): Take => ({
  key: { tonic: 'A', mode: 'major' },
  chart: chartOf('17 47 17 17 47 47 17 17 57 47 17 57', 'A'),
  feel: { beats: 4, steps: 3, swing: 0 },
  bars: barsOf(12),
  notes,
  frames: [],
  timed: true,
})

describe('place', () => {
  const take = popTake([])
  it('times a note against the nearest grid step and names it over its chord', () => {
    const p = place(take, n(59, 10.02))
    expect(p.offsetMs).toBeCloseTo(20)
    expect(p.strong).toBe(true)
    expect(p.chord.symbol).toBe('G')
    expect(p).toMatchObject({ role: 'chord', note: 'B', degree: '3', keyDegree: '3', bar: 0 })
  })
  it('counts beats 1 and 3 as strong, not 2 and 4', () => {
    expect(place(take, n(62, 11)).strong).toBe(true)
    expect(place(take, n(62, 10.5)).strong).toBe(false)
    expect(place(take, n(62, 10.25)).strong).toBe(false)
  })
  it('gives a note played just before a change to the new chord', () => {
    const p = place(take, n(66, 11.98))
    expect(p.chord.symbol).toBe('D')
    expect(p.bar).toBe(1)
    expect(p.offsetMs).toBeCloseTo(-20)
    expect(p.role).toBe('chord')
  })
  it('uses the swing of the style', () => {
    const swung: Take = { ...take, feel: { beats: 4, steps: 2, swing: 0.5 } }
    // The second 8th of beat 1 lands at 0.25 + 0.125 s
    expect(place(swung, n(62, 10.375)).offsetMs).toBeCloseTo(0)
  })
})

describe('changes and landings', () => {
  it('lists the chord changes, not repeated bars', () => {
    const c = changes(bluesTake([]))
    expect(c.map((x) => x.bar)).toEqual([0, 1, 2, 4, 6, 8, 9, 10, 11])
    expect(c.map((x) => x.chord.symbol).slice(0, 3)).toEqual(['A7', 'D7', 'A7'])
  })
  it('lands a chord tone picked near the downbeat or held through it', () => {
    const take = bluesTake([
      n(61, 10.01), // C# on A7: landed
      n(60, 11.5, 12.5), // C held from beat 4 of bar 1 through the change to D7 (its b7): landed
      n(58, 14.02), // Bb on A7: outside, not landed
    ])
    const l = landings(take, placeNotes(take))
    expect(l.slice(0, 3).map((x) => x.landed)).toEqual([true, true, false])
    expect(l[1]!.role).toMatchObject({ note: 'C', degree: 'b7' })
    expect(l[3]!.note).toBeNull()
  })
})

describe('readout', () => {
  it('counts strong-beat chord tones, density, range, timing and landings', () => {
    const take = popTake([
      n(59, 10.01), // B on G, beat 1: chord tone
      n(64, 11.03), // E on G, beat 3: scale tone
      n(57, 12.0), // A on D, beat 1: chord tone
      n(64, 12.5), // weak beat
    ])
    const r = readout(take, placeNotes(take))
    expect(r.strong).toEqual({ chord: 2, of: 3 })
    expect(r.perBar).toBeCloseTo(0.5)
    expect(r.range).toEqual({ low: 'A3', high: 'E4' })
    expect(r.timingMs).toBeCloseTo(5) // median of 10, 30, 0, 0
    expect(r.landed).toEqual({ x: 2, y: 8 })
  })
  it('leaves timing out until latency is calibrated', () => {
    const take = { ...popTake([n(59, 10.01)]), timed: false }
    expect(readout(take, placeNotes(take)).timingMs).toBeNull()
  })
})

describe('bestMoment', () => {
  it('picks the two bars with the most landed changes and strong chord tones', () => {
    const take = popTake([
      n(59, 10.0), // bar 0 lands
      n(64, 12.3), // bar 1 misses
      n(55, 14.0), // bar 2 lands (G over Em)
      n(64, 16.0), // bar 3 lands (E over C)
      n(60, 17.0), // bar 3 beat 3, C over C
    ])
    expect(bestMoment(take, placeNotes(take))).toBe(2)
  })
  it('needs at least 3 notes', () => {
    const take = popTake([n(59, 10.0)])
    expect(bestMoment(take, placeNotes(take))).toBeNull()
  })
})

describe('breathless', () => {
  it('flags 4 bars with no rest of a beat', () => {
    const run = Array.from({ length: 34 }, (_, i) => n(60 + (i % 3), 10 + i * 0.25, 10 + i * 0.25 + 0.24))
    const take = popTake(run)
    expect(breathless(take, placeNotes(take))).toEqual([0])
  })
  it('is happy with a beat of space in every 4 bars', () => {
    const notes = Array.from({ length: 32 }, (_, i) => n(60, 10 + i * 0.25, 10 + i * 0.25 + 0.2)).filter(
      (x) => !(x.start >= 13 && x.start < 13.5),
    )
    const take = popTake(notes)
    expect(breathless(take, placeNotes(take))).toEqual([])
  })
})
