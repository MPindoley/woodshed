import { describe, expect, it } from 'vitest'
import { scale } from './scales'
import { melody, READING } from './reading'
import { seeded } from './phrases'

const lines = (level: keyof typeof READING, tonic: string, bars = 8) =>
  Array.from({ length: 25 }, (_, s) => melody(level, tonic, bars, seeded(s + 1)))

describe('melody', () => {
  it('stays in the key and the position', () => {
    for (const tonic of READING.first.keys)
      for (const line of lines('first', tonic)) {
        const names = new Set(scale(tonic, 'major').map((n) => n.note))
        expect(line.every((n) => names.has(n.note))).toBe(true)
        expect(line.every((n) => n.fret >= 0 && n.fret <= 4)).toBe(true)
        expect(new Set(line.map((n) => n.midi)).size).toBeGreaterThan(3)
      }
    for (const line of lines('fifth', 'C')) expect(line.every((n) => n.fret >= 4 && n.fret <= 9)).toBe(true)
  })
  it('starts on a chord tone, moves mostly by step, and ends on the 1', () => {
    for (const line of lines('first', 'G')) {
      expect(['1', '3', '5']).toContain(line[0]!.degree)
      expect(line.at(-1)!.degree).toBe('1')
      line.slice(1).forEach((n, i) => expect(Math.abs(n.midi - line[i]!.midi)).toBeLessThanOrEqual(9))
      const steps = line.slice(1).filter((n, i) => Math.abs(n.midi - line[i]!.midi) <= 2)
      expect(steps.length).toBeGreaterThan(line.length / 2)
    }
  })
  it('comes home by a 4th at most', () => {
    for (const level of ['first', 'fifth'] as const)
      for (const tonic of READING[level].keys)
        for (const easy of [true, false])
          for (let s = 1; s <= 40; s++) {
            const line = melody(level, tonic, 4, seeded(s), easy)
            expect(line.at(-1)!.degree).toBe('1')
            expect(Math.abs(line.at(-1)!.midi - line.at(-2)!.midi)).toBeLessThanOrEqual(6)
          }
  })
  it('keeps the first lines to the notes the lessons show: string 4 up, and string 3 up in fifth position', () => {
    const lowest = (level: 'first' | 'fifth') =>
      Math.max(
        ...READING[level].keys.flatMap((t) =>
          Array.from({ length: 40 }, (_, s) => melody(level, t, 4, seeded(s + 1), true)).flatMap((l) =>
            l.map((n) => n.string),
          ),
        ),
      )
    expect(lowest('first')).toBe(4)
    expect(lowest('fifth')).toBe(3)
  })
  it('never plays one pitch twice in a row, so the mic can tell the notes apart', () => {
    for (const line of [...lines('first', 'D'), ...lines('fifth', 'A')])
      line.slice(1).forEach((n, i) => expect(n.midi).not.toBe(line[i]!.midi))
  })
  it('fills its bars, on the level’s grid', () => {
    const first = lines('first', 'C', 4)[0]!
    expect(Math.max(...first.map((n) => n.at + n.dur))).toBeLessThanOrEqual(64)
    expect(Math.max(...first.map((n) => n.at))).toBeGreaterThanOrEqual(48)
    expect(first.every((n) => n.at % 2 === 0)).toBe(true)
    const shuffle = lines('fifth', 'C', 4)[0]!
    expect(shuffle.every((n) => n.at % 3 !== 1)).toBe(true)
  })
})
