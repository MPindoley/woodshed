import { describe, expect, it } from 'vitest'
import { seeded } from './phrases'
import { barHits, RHYTHMS, rhythmLine, SHUFFLES } from './rhythms'

describe('the one-bar rhythms', () => {
  it('are 40, ten a grade, none twice', () => {
    expect(RHYTHMS.map((g) => g.length)).toEqual([10, 10, 10, 10])
    expect(new Set(RHYTHMS.flat()).size).toBe(40)
  })
  it('fill a bar of 16ths, and hold only a note that has started', () => {
    for (const r of RHYTHMS.flat()) expect(r).toMatch(/^(?!.*(^|\.)-)[x.-]{16}$/)
    for (const r of SHUFFLES) expect(r).toMatch(/^(?!.*(^|\.)-)[x.-]{12}$/)
  })
  it('add one thing a grade: quarters, 8ths, 16ths, then hits behind a rest', () => {
    const steps = (g: number) => RHYTHMS[g]!.flatMap((r) => barHits(r).map((h) => h.at))
    expect(steps(0).every((s) => s % 4 === 0)).toBe(true)
    expect(steps(1).every((s) => s % 2 === 0)).toBe(true)
    expect(RHYTHMS[2]!.every((r) => barHits(r).some((h) => h.at % 2 === 1))).toBe(true)
    // A dotted 8th is not taught yet: no hit lasts three 16ths.
    for (const r of RHYTHMS.flat()) for (const h of barHits(r)) expect([1, 2, 4, 8, 16], r).toContain(h.dur)
    expect(RHYTHMS[3]!.every((r) => /\.\.x|x-\.\./.test(r))).toBe(true)
  })
})

describe('barHits', () => {
  it('reads hits and how long they last', () => {
    expect(barHits('x---..x-x-------')).toEqual([
      { at: 0, dur: 4 },
      { at: 6, dur: 2 },
      { at: 8, dur: 8 },
    ])
  })
})

describe('rhythmLine', () => {
  it('strums muted strings, bar after bar, from the grade’s rhythms and easier ones', () => {
    const line = rhythmLine(2, 8, seeded(3))
    expect(line.every((n) => n.tech.includes('mute') && n.note === 'B')).toBe(true)
    expect(Math.max(...line.map((n) => n.at))).toBeGreaterThanOrEqual(7 * 16)
    expect(line.every((n) => n.at % 2 === 0)).toBe(true)
  })
  it('never plays one bar twice in a row, and is mostly the grade’s own', () => {
    for (let s = 1; s < 30; s++) {
      const line = rhythmLine(4, 8, seeded(s))
      const bars = Array.from({ length: 8 }, (_, b) =>
        line
          .filter((n) => Math.floor(n.at / 16) === b)
          .map((n) => `${n.at % 16}/${n.dur}`)
          .join(' '),
      )
      bars.slice(1).forEach((b, i) => expect(b).not.toBe(bars[i]))
      const own = RHYTHMS[3]!.map((r) =>
        barHits(r)
          .map((h) => `${h.at}/${h.dur}`)
          .join(' '),
      )
      expect(bars.filter((b) => own.includes(b)).length).toBeGreaterThanOrEqual(4)
    }
  })
})
