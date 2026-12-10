import { describe, expect, it } from 'vitest'
import { neckLayout, wire } from './geometry'

describe('neck geometry', () => {
  it('puts the 12th fret at half the scale length and the 24th at three quarters', () => {
    expect(wire(12)).toBeCloseTo(0.5)
    expect(wire(24)).toBeCloseTo(0.75)
  })

  it('narrows the frets going up the neck', () => {
    const n = neckLayout(22, 6, false)
    const widths = Array.from({ length: 22 }, (_, i) => n.wireX(i + 1) - n.wireX(i))
    widths.slice(1).forEach((w, i) => expect(w).toBeLessThan(widths[i]!))
    expect(widths[0]! / widths[11]!).toBeCloseTo(2 ** (11 / 12))
  })

  it('mirrors the neck for left-handed players', () => {
    const right = neckLayout(24, 6, false)
    const left = neckLayout(24, 6, true)
    for (const f of [0, 1, 12, 24]) expect(left.noteX(f)).toBeCloseTo(right.width - right.noteX(f))
  })

  it.each([false, true])('finds the cell under each marker (left-handed: %s)', (lefty) => {
    const n = neckLayout(22, 6, lefty)
    for (let string = 1; string <= 6; string++)
      for (let fret = 0; fret <= 22; fret++)
        expect(n.cellAt(n.noteX(fret), n.stringY(string))).toEqual({ string, fret })
  })

  it('puts string 1 (high E) on top', () => {
    const n = neckLayout(22, 6, false)
    expect(n.stringY(1)).toBeLessThan(n.stringY(6))
  })
})
