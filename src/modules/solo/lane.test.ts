import { describe, expect, it } from 'vitest'
import { DEFAULT_OPTIONS } from '../../practice/cards'
import { chartOf } from '../../practice/take.fixture'
import { TUNINGS } from '../../theory/fretboard'
import type { Key } from '../../theory/types'
import { lane, lickWindow, positionsFor, type LaneInput } from './lane'

const A: Key = { tonic: 'A', mode: 'major' }
const blues = chartOf('17 47 17 17 47 47 17 17 57 47 17 57', 'A')
const [A7, D7] = [blues[0]![0]!, blues[1]![0]!]
const cells = (ns: { string: number; fret: number }[]) =>
  ns.map((n) => `${n.string}:${n.fret}`).sort((a, b) => a.localeCompare(b))
const names = (ns: { note: string; degree: string }[]) =>
  [...new Set(ns.map((n) => `${n.note}=${n.degree}`))].sort()

const base = (over: Partial<LaneInput>): LaneInput => ({
  key: A,
  chord: A7,
  coming: null,
  window: [4, 9],
  card: 'thirds',
  options: DEFAULT_OPTIONS,
  reference: 'chord',
  guide: null,
  nextGuide: null,
  neck: {},
  ...over,
})

describe('positionsFor', () => {
  it('offers the whole neck, then the five minor boxes for a blues (home is a 7 chord), widened a fret', () => {
    const p = positionsFor(A, blues, {})
    expect(p.map((x) => x.name)).toHaveLength(6)
    expect(p[0]!.window).toBeUndefined()
    // A minor pentatonic box 1: frets 5–8 from the A on low E.
    expect(p[1]).toEqual({ name: 'Box 1 · from fret 5', window: [4, 9] })
  })

  it('uses major boxes for 1 5 6- 4, each box once at its lowest place', () => {
    const p = positionsFor({ tonic: 'G', mode: 'major' }, chartOf('1 5 6- 4', 'G'), {})
    // G major pentatonic box 1 starts on the G at fret 3 of low E.
    expect(p[1]!.window![0]).toBeLessThanOrEqual(3)
    expect(p.slice(1).map((x) => x.name.split(' ·')[0])).toEqual([
      'Box 1',
      'Box 2',
      'Box 3',
      'Box 4',
      'Box 5',
    ])
  })

  it('offers only the whole neck in a tuning without the standard intervals', () => {
    const names = (tuning: keyof typeof TUNINGS) =>
      positionsFor(A, blues, { tuning: TUNINGS[tuning] }).map((x) => x.name)
    expect(names('dadgad')).toEqual(['Whole neck'])
    expect(names('drop-d')).toEqual(['Whole neck'])
    expect(names('half-step-down')).toHaveLength(6)
  })
})

describe('lane', () => {
  it('shows the chord tones in the window and rings the 3rds (Chord tones card)', () => {
    const l = lane(base({}))
    expect(names(l.notes)).toEqual(['A=1', 'C#=3', 'E=5', 'G=b7'])
    expect(l.notes.every((n) => n.fret >= 4 && n.fret <= 9)).toBe(true)
    expect(cells(l.rings)).toEqual(cells(l.notes.filter((n) => n.degree === '3')))
    expect(l.ghosts).toEqual([])
  })

  it('ghosts the next chord’s 3rd and 7th when the change is a beat away', () => {
    const l = lane(base({ card: 'motif', coming: D7 }))
    expect(names(l.ghosts)).toEqual(['C=b7', 'F#=3'])
  })

  it('labels from the key tonic when asked', () => {
    const l = lane(base({ card: 'motif', chord: D7 }))
    expect(names(l.notes)).toContain('D=1')
    expect(names(lane(base({ card: 'motif', chord: D7, reference: 'key' })).notes)).toContain('D=4')
  })

  it('Three notes and One note show just their key degrees, named from the key like their instruction', () => {
    const l = lane(base({ card: 'three', chord: D7 }))
    expect(names(l.notes)).toEqual(['A=1', 'C=b3', 'D=4'])
    const one = lane(base({ card: 'rhythm', chord: D7, options: { ...DEFAULT_OPTIONS, degree: 'b3' } }))
    expect(names(one.notes)).toEqual(['C=b3'])
  })

  it('3 over 1, b3 over 4 rings the 3rd of the key that belongs over the chord, named from the key', () => {
    const one = lane(base({ card: 'mix' }))
    expect(names(one.notes)).toEqual(['A=1', 'C#=3', 'E=5', 'G=b7'])
    expect(cells(one.rings)).toEqual(cells(one.notes.filter((n) => n.note === 'C#')))
    const four = lane(base({ card: 'mix', chord: D7 }))
    expect(names(four.notes)).toEqual(['A=1', 'C=b3', 'D=4', 'F#=6'])
    expect(cells(four.rings)).toEqual(cells(four.notes.filter((n) => n.note === 'C')))
    expect(lane(base({ card: 'mix', chord: blues[8]![0]! })).rings).toEqual([]) // the 5 chord: neither
  })

  it('One string only shows the chord tones along that string', () => {
    const l = lane(base({ card: 'string', window: [4, 9] }))
    expect(new Set(l.notes.map((n) => n.string))).toEqual(new Set([2]))
    expect(l.notes.some((n) => n.fret > 9)).toBe(true)
  })

  it('Enclosures ghost the next chord’s 3rd and its neighbors above and below', () => {
    const l = lane(base({ card: 'enclose', coming: D7 }))
    const targets = l.rings
    expect(targets.length).toBeGreaterThan(0)
    // F# (3 of D7), with G# above it (A major's next scale tone) and E# a half step below.
    expect(names(l.ghosts)).toEqual(['E#=#2', 'F#=3', 'G#=#4'])
  })

  it('Enclosures ghost each spot once, though two targets a string apart share a neighbor', () => {
    const ghosts = cells(lane(base({ card: 'enclose', coming: D7, window: undefined })).ghosts)
    expect(ghosts).toEqual([...new Set(ghosts)])
  })

  it('Free play shows the key’s pentatonic, or the notes of the lick being varied', () => {
    expect(names(lane(base({ card: 'free' })).notes)).toEqual(['A=1', 'B=2', 'C#=3', 'E=5', 'F#=6'])
    const minor = lane(base({ card: 'free', degrees: ['1', 'b3', '4', '5', 'b7'] }))
    expect(names(minor.notes)).toEqual(['A=1', 'C=b3', 'D=4', 'E=5', 'G=b7'])
  })
})

describe('lickWindow', () => {
  it('is the lick’s own frets widened by one, at least a hand wide, on the neck', () => {
    expect(lickWindow([8, 5, 7], {})).toEqual([4, 9])
    expect(lickWindow([5, 5], {})).toEqual([4, 9])
    expect(lickWindow([0, 3], {})).toEqual([0, 4])
    expect(lickWindow([19, 22], {})).toEqual([18, 22])
    expect(lickWindow([5, 8], { capo: 5 })).toEqual([5, 9])
  })
  it('is the whole neck in a tuning without the standard intervals, where the tab’s frets mean other notes', () => {
    expect(lickWindow([5, 8], { tuning: TUNINGS.dadgad })).toBeUndefined()
  })
})
