import { describe, expect, it } from 'vitest'
import { CALL_LEVELS, callPhrase, seeded } from './phrases'
import { CHROMATIC } from './ear'

const MINOR_PENT = ['1', 'b3', '4', '5', 'b7']

describe('call phrases', () => {
  it('follows each level: note count, grid, length and range', () => {
    for (let level = 1; level <= 6; level++) {
      const L = CALL_LEVELS[level - 1]!
      for (let seed = 1; seed <= 40; seed++) {
        const p = callPhrase(level, 'A', 'minor-pentatonic', seeded(seed))
        expect(p.length).toBeGreaterThanOrEqual(L.notes[0])
        expect(p.length).toBeLessThanOrEqual(L.notes[1])
        const span = Math.max(...p.map((n) => n.midi)) - Math.min(...p.map((n) => n.midi))
        expect(span).toBeLessThanOrEqual(L.range)
        for (const n of p) {
          expect((n.at * L.grid) % 1).toBe(0)
          expect(n.at + n.dur).toBeLessThanOrEqual(L.bars * 4 - 1 + 1e-9)
          expect(n.dur).toBeGreaterThan(0)
        }
        expect(['1', '5']).toContain(p.at(-1)!.degree)
        if (!L.chromatic) for (const n of p) expect(MINOR_PENT).toContain(n.degree)
      }
    }
  })

  it('starts on beat 1 until the syncopated levels', () => {
    for (let seed = 1; seed <= 20; seed++)
      expect(callPhrase(3, 'E', 'minor-pentatonic', seeded(seed))[0]!.at).toBe(0)
  })

  it('puts a note off the beat from level 2', () => {
    for (let level = 2; level <= 6; level++)
      for (let seed = 1; seed <= 100; seed++)
        expect(callPhrase(level, 'E', 'minor-pentatonic', seeded(seed)).some((n) => n.at % 1 !== 0)).toBe(
          true,
        )
  })

  it('never calls the same note twice at level 1', () => {
    for (const scale of ['minor-pentatonic', 'major-pentatonic'] as const)
      for (let seed = 1; seed <= 300; seed++) {
        const [a, b] = callPhrase(1, 'A', scale, seeded(seed))
        expect(a!.midi).not.toBe(b!.midi)
      }
  })

  it('stays within an octave at level 6, chromatic note included', () => {
    for (const scale of ['minor-pentatonic', 'major-pentatonic'] as const)
      for (let seed = 1; seed <= 1000; seed++) {
        const midis = callPhrase(6, 'A', scale, seeded(seed)).map((n) => n.midi)
        expect(Math.max(...midis) - Math.min(...midis)).toBeLessThanOrEqual(12)
      }
  })

  it('adds a chromatic note at level 6', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const p = callPhrase(6, 'A', 'minor-pentatonic', seeded(seed))
      expect(p.some((n) => !MINOR_PENT.includes(n.degree))).toBe(true)
      for (const n of p) expect(CHROMATIC).toContain(n.degree)
    }
  })

  it('spells notes from the key and keeps major pentatonic degrees', () => {
    const p = callPhrase(4, 'Bb', 'major-pentatonic', seeded(7))
    for (const n of p) expect(['1', '2', '3', '5', '6']).toContain(n.degree)
    expect(p.every((n) => ['Bb', 'C', 'D', 'F', 'G'].includes(n.note))).toBe(true)
  })

  it('is the same phrase for the same seed', () => {
    expect(callPhrase(5, 'G', 'minor-pentatonic', seeded(3))).toEqual(
      callPhrase(5, 'G', 'minor-pentatonic', seeded(3)),
    )
  })
})
