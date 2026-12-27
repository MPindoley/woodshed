import { describe, expect, it } from 'vitest'
import type { QualityId } from './chords'
import { chart, stringFrets, voicings, type VoicingType } from './voicings'

const charts = (root: string, q: QualityId, opts?: Parameters<typeof voicings>[2]) =>
  voicings(root, q, opts).map((v) => chart(v))

const typesOf = (root: string, q: QualityId, c: string) =>
  voicings(root, q).find((v) => chart(v) === c)?.types

describe('voicings', () => {
  it.each([
    ['C', 'maj', 'x32010', 'open'],
    ['G', '7', '320001', 'open'],
    ['C', 'maj7', 'x-x-10-12-12-12', 'drop2'],
    ['G', '7', '3x343x', 'drop3'],
    ['G', '7', '3x34xx', 'shell'],
    ['C', 'maj7', 'x3x45x', 'shell'],
    ['C', 'add9', 'x32030', 'open'],
  ] as [string, QualityId, string, VoicingType][])('%s %s includes %s tagged %s', (root, q, c, type) => {
    expect(charts(root, q)).toContain(c)
    expect(typesOf(root, q, c)).toContain(type)
  })

  it('lists voicings from the nut up the neck', () => {
    const top = charts('C', 'maj').slice(0, 3)
    expect(top).toContain('x32010')
  })

  it('lists easier open voicings first', () => {
    const c = charts('C', 'maj7')
    expect(c.indexOf('x32000')).toBeLessThan(c.indexOf('x32410'))
  })

  it('writes charts from the capo: the C shape with a capo on 2 is D', () => {
    const d = voicings('D', 'maj', { capo: 2 }).find((v) => chart(v) === 'x54232')!
    expect(chart(d, 2)).toBe('x32010')
  })

  it('lists voicings from the capo up the neck', () => {
    // With a capo on 3, a string at fret 3 rings open: the shape's place is its lowest fretted note above it.
    const lowest = voicings('Eb', 'maj', { capo: 3 })
      .filter((v) => !v.types.includes('open'))
      .map((v) => Math.min(...v.notes.filter((n) => n.fret > 3).map((n) => n.fret)))
    expect(lowest.length).toBeGreaterThan(20)
    expect(lowest).toEqual([...lowest].sort((x, y) => x - y))
  })

  it('includes the F barre chord', () => {
    expect(charts('F', 'maj')).toContain('133211')
  })

  it('drops the 5th and 9th of a 13 chord', () => {
    expect(charts('G', '13')).toContain('3x345x')
  })

  it('keeps the root in the bass unless asked', () => {
    for (const v of voicings('A', 'm7')) expect(v.notes[0]!.degree).toBe('1')
    expect(voicings('A', 'm7', { rootInBass: false }).some((v) => v.notes[0]!.degree !== '1')).toBe(true)
  })

  it('never stretches past 4 frets or 4 fingers by default', () => {
    for (const q of ['maj9', '13', 'm9', '7#9'] as QualityId[]) {
      for (const v of voicings('C', q)) {
        expect(v.span).toBeLessThanOrEqual(3)
        expect(v.fingers).toBeLessThanOrEqual(4)
      }
    }
  })

  it('allows a wider stretch when asked', () => {
    const wide = voicings('C', 'maj9', { maxSpan: 4 })
    expect(wide.length).toBeGreaterThan(voicings('C', 'maj9').length)
    expect(wide.some((v) => v.span === 4)).toBe(true)
  })

  it('filters by type, string set and fret window', () => {
    const drop2 = voicings('C', 'maj7', { type: 'drop2' })
    expect(drop2.length).toBeGreaterThan(0)
    expect(drop2.every((v) => v.types.includes('drop2'))).toBe(true)

    const top4 = voicings('C', 'maj7', { strings: [4, 3, 2, 1] })
    expect(top4.length).toBeGreaterThan(0)
    expect(top4.every((v) => v.notes.map((n) => n.string).join() === '4,3,2,1')).toBe(true)

    const mid = voicings('C', 'maj7', { window: [7, 10] })
    expect(mid.length).toBeGreaterThan(0)
    expect(mid.every((v) => v.notes.every((n) => n.fret >= 7 && n.fret <= 10))).toBe(true)
  })

  it('every voicing holds all required chord tones', () => {
    for (const v of voicings('D', '9')) {
      const degrees = new Set(v.notes.map((n) => n.degree))
      for (const d of ['1', '3', 'b7', '9']) expect(degrees.has(d)).toBe(true)
    }
  })
})

describe('stringFrets', () => {
  it('names the strings and lists frets low string first, whatever order the notes come in', () => {
    const notes = [
      { string: 2, fret: 8 },
      { string: 4, fret: 10 },
      { string: 3, fret: 9 },
    ]
    expect(stringFrets([notes])).toBe('strings 4-3-2: 10 9 8')
  })

  it('counts frets from the capo and joins more shapes on the same strings with "or"', () => {
    const low = [
      { string: 5, fret: 7 },
      { string: 4, fret: 5 },
      { string: 3, fret: 3 },
    ]
    const high = low.map((n) => ({ ...n, fret: n.fret + 12 }))
    expect(stringFrets([low, high], 2)).toBe('strings 5-4-3: 5 3 1 or 17 15 13')
  })
})
