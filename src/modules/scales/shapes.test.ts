import { describe, expect, it } from 'vitest'
import { mixPartner, shapesFor } from './shapes'

describe('scale shapes', () => {
  it('lists the A minor pentatonic boxes up the neck, box 1 at the 5th fret', () => {
    const { positions, nps } = shapesFor('A', 'minor-pentatonic')
    const box1 = positions.find((p) => p.name.startsWith('Box 1'))!
    expect(box1.name).toBe('Box 1 (E shape) · from fret 5')
    expect(box1.window).toEqual([5, 8])
    positions.slice(1).forEach((p, i) => expect(p.window[0]).toBeGreaterThanOrEqual(positions[i]!.window[0]))
    expect(nps).toEqual([])
  })

  it('gives 7-note scales CAGED positions and 3NPS patterns, named from the capo', () => {
    const { positions, nps } = shapesFor('G', 'major', { capo: 3 })
    expect(positions.every((p) => p.window[0] >= 3)).toBe(true)
    expect(nps.length).toBeGreaterThan(0)
    expect(positions[0]!.name).toMatch(/position · from fret \d+$/)
  })

  it('mixes minor and major pentatonic', () => {
    expect(mixPartner('blues')).toBe('major-pentatonic')
    expect(mixPartner('major-blues')).toBe('minor-pentatonic')
    expect(mixPartner('dorian')).toBeUndefined()
  })
})
