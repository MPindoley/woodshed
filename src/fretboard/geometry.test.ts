import { describe, expect, it } from 'vitest'
import { GAP, gesture, labelSpot, neckLayout, scrollToShow, wire } from './geometry'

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

describe('scrolling the phone strip to the notes', () => {
  it('leaves the strip alone when the notes are already in view', () => {
    expect(scrollToShow(100, 300, 400, 0)).toBeNull()
    expect(scrollToShow(500, 800, 400, 450)).toBeNull()
  })

  it('centers notes that are out of view', () => {
    expect(scrollToShow(900, 1100, 400, 0)).toBe(800)
    expect(scrollToShow(100, 300, 400, 600)).toBe(0)
  })

  it('never scrolls before the nut', () => {
    expect(scrollToShow(20, 120, 400, 500)).toBe(0)
  })

  it('leaves the strip where it is when the notes span more than a screen', () => {
    expect(scrollToShow(0, 1300, 400, 250)).toBeNull()
  })
})

describe('telling touches apart', () => {
  it('is a tap while the finger stays put, wobble included', () => {
    expect(gesture(0, 0)).toBe('tap')
    expect(gesture(-6, 8)).toBe('tap')
  })

  it('is a swipe once it goes sideways, slanted or not', () => {
    expect(gesture(-40, 2)).toBe('swipe')
    expect(gesture(30, -24)).toBe('swipe')
  })

  it('is a drag once it goes across the strings', () => {
    expect(gesture(3, 26)).toBe('drag')
    expect(gesture(-20, -48)).toBe('drag')
  })
})

describe('placing a move label', () => {
  const box = { w: 11, h: 8 }
  const [from, to] = [
    { x: 100, y: 68 },
    { x: 200, y: 68 },
  ]

  it('goes in the gap above the string, halfway along the move', () => {
    expect(labelSpot(from, to, box, [from, to], 14)).toEqual({ x: 150, y: 68 - GAP / 2 })
  })

  it('goes below when a marker on the string above is in the way', () => {
    expect(labelSpot(from, to, box, [from, to, { x: 150, y: 68 - GAP }], 14)).toEqual({
      x: 150,
      y: 68 + GAP / 2,
    })
  })

  it('stays above when both gaps are as crowded', () => {
    const crowd = [
      { x: 150, y: 68 - GAP },
      { x: 150, y: 68 + GAP },
    ]
    expect(labelSpot(from, to, box, crowd, 14).y).toBe(68 - GAP / 2)
  })
})
