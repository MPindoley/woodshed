import { Interval, Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { degreeToInterval } from '../theory/intervals'
import {
  COMPING,
  MUTING_DRILLS,
  compSteps,
  overCapo,
  patternNotes,
  shapeNotes,
  strokes,
  type CompPattern,
} from './comping'

const cells = (grid: string) => grid.replace(/[\s|]/g, '').split('')

describe('constant-motion grids and muting drills', () => {
  it('reads s as a strum, x as a muted scratch and . as a rest', () => {
    expect(strokes('sx.s')).toEqual(['strum', 'mute', 'rest', 'strum'])
    expect(() => strokes('sq')).toThrow(/q/)
  })

  it('has the three muting drills, each one bar of 16ths with a plain line of what to do', () => {
    expect(MUTING_DRILLS.map((d) => d.id)).toEqual(expect.arrayContaining(['scratch', 'palm', 'ghost']))
    for (const d of MUTING_DRILLS) {
      expect(strokes(d.grid), d.id).toHaveLength(16)
      expect(d.line.length, d.id).toBeGreaterThan(20)
    }
  })
})

describe('comping patterns', () => {
  it('has 8 patterns with unique ids: top-string chords, double stops and single-note lines', () => {
    expect(COMPING).toHaveLength(8)
    expect(new Set(COMPING.map((p) => p.id)).size).toBe(8)
    const kinds = new Set(COMPING.map((p) => p.kind))
    expect([...kinds].sort()).toEqual(['chords', 'double-stops', 'single-notes'])
  })

  it('every grid is whole bars of 16ths, uses only its own shapes, and never starts on a hold', () => {
    for (const p of COMPING) {
      const g = cells(p.grid)
      expect(g.length % 16, p.id).toBe(0)
      expect(g[0], p.id).not.toBe('-')
      for (const c of g) expect('x-.'.includes(c) || c in p.shapes, `${p.id}: ${c}`).toBe(true)
      for (const k of Object.keys(p.shapes)) expect(g, `${p.id} uses ${k}`).toContain(k)
    }
  })

  it('spells every note by its degree from the shape root, and the degree matches the pitch (hand-checked)', () => {
    for (const p of COMPING)
      for (const [k, shape] of Object.entries(p.shapes))
        for (const n of shapeNotes(shape)) {
          const semis = Interval.semitones(degreeToInterval(n.degree))!
          expect((n.midi - Note.chroma(shape.root)! + 120) % 12, `${p.id} ${k} ${n.degree}`).toBe(semis % 12)
          expect(Note.chroma(n.note)).toBe(n.midi % 12)
        }
    const ninth = COMPING.find((p) => p.id === 'ninth')!
    expect(shapeNotes(ninth.shapes.a!).map((n) => `${n.note} ${n.degree}`)).toEqual(['G# 3', 'D b7', 'F# 9'])
    const rnb = COMPING.find((p) => p.id === 'rnb')!
    expect(shapeNotes(rnb.shapes.a!).map((n) => n.note)).toEqual(['F#', 'A', 'C#'])
  })

  it('chords are 3 notes on adjacent strings, double stops 2, lines 1; each fits under the hand', () => {
    const size = { chords: 3, 'double-stops': 2, 'single-notes': 1 }
    for (const p of COMPING) {
      for (const shape of Object.values(p.shapes)) {
        expect(shape.notes, p.id).toHaveLength(size[p.kind])
        const strings = shape.notes.map((n) => n.string).sort()
        strings.forEach((s, i) => i && expect(s - strings[i - 1]!, p.id).toBe(1))
        const frets = shape.notes.map((n) => n.fret)
        expect(Math.max(...frets) - Math.min(...frets), `${p.id} ${shape.name}`).toBeLessThanOrEqual(3)
      }
      // A line stays in one 5-fret position.
      const frets = patternNotes(p).map((n) => n.fret)
      if (p.kind === 'single-notes')
        expect(Math.max(...frets) - Math.min(...frets), p.id).toBeLessThanOrEqual(4)
    }
  })

  it('every pattern has a plain line, a tempo, and swing only between 50 and 75', () => {
    for (const p of COMPING) {
      expect(p.line.length, p.id).toBeGreaterThan(20)
      expect(p.bpm).toBeGreaterThanOrEqual(60)
      if (p.swing !== undefined) expect(p.swing >= 50 && p.swing <= 75, p.id).toBe(true)
    }
  })
})

describe('a pattern over a capo', () => {
  it('stays put when every shape sits above the capo, else plays 12 frets up, and never leaves the neck', () => {
    const thirds = COMPING.find((p) => p.id === 'thirds')!
    expect(overCapo(thirds, 3)).toBe(thirds)
    const frets = (p: CompPattern) => patternNotes(p).map((n) => n.fret)
    expect(frets(overCapo(thirds, 4))).toEqual(frets(thirds).map((f) => f + 12))
    for (const p of COMPING)
      for (let capo = 0; capo <= 9; capo++)
        for (const f of frets(overCapo(p, capo)))
          expect(f >= capo && f <= 22, `${p.id} capo ${capo}`).toBe(true)
  })
})

describe('steps of a pattern', () => {
  const p: CompPattern = {
    id: 't',
    title: 'Test',
    kind: 'chords',
    chord: 'C',
    line: 'A test pattern for the step reader.',
    bpm: 80,
    shapes: {
      a: {
        name: 'C',
        root: 'C',
        notes: [
          { string: 3, fret: 5, degree: '1' },
          { string: 2, fret: 5, degree: '3' },
          { string: 1, fret: 3, degree: '5' },
        ],
      },
      b: { name: 'F', root: 'F', notes: [{ string: 3, fret: 5, degree: '5' }] },
    },
    grid: 'x.a- -.x. b--- ..-.',
  }

  it('a letter strums its shape and rings through the holds; x scratches the shape in hand; . and - are rests', () => {
    const s = compSteps(p)
    expect(s.map((x) => x.stroke)).toEqual(strokes('x.s. ..x. s... ....'))
    expect(s[2]).toMatchObject({ shape: 'a', ring: 3 })
    expect(s[8]).toMatchObject({ shape: 'b', ring: 4 })
    // A scratch before any strum uses the first shape in the grid; after one, the shape last strummed.
    expect(s[0]).toMatchObject({ stroke: 'mute', shape: 'a', ring: 1 })
    expect(s[6]).toMatchObject({ stroke: 'mute', shape: 'a' })
    // A hold after a scratch or a rest keeps nothing ringing.
    expect(s[14]).toMatchObject({ stroke: 'rest', ring: 0 })
  })
})
