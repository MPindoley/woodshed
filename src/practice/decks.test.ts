import { describe, expect, it } from 'vitest'
import { QUALITIES } from '../theory/chords'
import { CHROMATIC } from '../theory/ear'
import { DECKS, cardPrompt, reviewQueue } from './decks'

describe('review decks', () => {
  it('holds 72 fret notes, natural notes on strings 6 and 5 first', () => {
    expect(DECKS.fret).toHaveLength(72)
    expect(new Set(DECKS.fret).size).toBe(72)
    expect(DECKS.fret.slice(0, 8)).toEqual([
      'fret:6:C',
      'fret:6:D',
      'fret:6:E',
      'fret:6:F',
      'fret:6:G',
      'fret:6:A',
      'fret:6:B',
      'fret:5:C',
    ])
    expect(DECKS.fret.slice(14, 21).every((id) => id.startsWith('fret:4:'))).toBe(true)
    expect(DECKS.fret.slice(42).every((id) => id.includes('#'))).toBe(true)
  })

  it('splits the formulas into triads and 7ths then extensions, keeping the formula: ids', () => {
    expect(DECKS.triad).toEqual([
      'formula:maj',
      'formula:min',
      'formula:dim',
      'formula:aug',
      'formula:sus2',
      'formula:sus4',
    ])
    expect(DECKS.seventh[0]).toBe('formula:7')
    expect(DECKS.seventh.indexOf('formula:maj7')).toBeLessThan(DECKS.seventh.indexOf('formula:9'))
    expect([...DECKS.triad, ...DECKS.seventh].map((id) => id.slice(8)).sort()).toEqual(
      Object.keys(QUALITIES).sort(),
    )
  })

  it('asks for all fifteen key signatures, from none to seven accidentals, sharps first', () => {
    expect(DECKS.signature).toEqual(
      'C G F D Bb A Eb E Ab B Db F# Gb C# Cb'.split(' ').map((t) => `signature:${t}`),
    )
  })

  it('introduces degrees 1 5 3 4 6 2 7, then the chromatic ones', () => {
    expect(DECKS.degree.map((id) => id.split(':')[1]).sort()).toEqual([...CHROMATIC].sort())
    expect(DECKS.degree.map((id) => id.split(':')[1])).toEqual([
      '1',
      '5',
      '3',
      '4',
      '6',
      '2',
      '7',
      'b3',
      'b7',
      'b6',
      'b2',
      '#4',
    ])
  })

  it('makes fixed 4-bar progressions by ear level, each level with a chord new to it', () => {
    expect(DECKS.progression).toHaveLength(16)
    expect(new Set(DECKS.progression).size).toBe(16)
    expect(DECKS.progression.slice(0, 4).every((id) => id.startsWith('prog:1:1 '))).toBe(true)
    expect(DECKS.progression.slice(4, 8).every((id) => id.includes('6-'))).toBe(true)
    expect(DECKS.progression.slice(8, 12).every((id) => / [23]-/.test(id))).toBe(true)
    expect(DECKS.progression.slice(12).every((id) => /b7|b6|4-/.test(id))).toBe(true)
  })

  it('reads a card back into its prompt', () => {
    expect(cardPrompt('fret:6:G')).toEqual({ deck: 'fret', string: 6, note: 'G' })
    expect(cardPrompt('fret:2:C#')).toEqual({ deck: 'fret', string: 2, note: 'C#' })
    expect(cardPrompt('formula:m7b5')).toEqual({ deck: 'formula', quality: 'm7b5' })
    expect(cardPrompt('signature:Eb')).toEqual({ deck: 'signature', tonic: 'Eb' })
    expect(cardPrompt('degree:b3')).toEqual({ deck: 'degree', degree: 'b3' })
    expect(cardPrompt('prog:2:1 6- 4 5')).toEqual({ deck: 'progression', level: 2, text: '1 6- 4 5' })
    expect(cardPrompt('lick:flat-seven-bend')).toEqual({ deck: 'lick', id: 'flat-seven-bend' })
  })
})

describe('reviewQueue', () => {
  const now = 1_000_000
  it('serves due cards first, earliest first, then new cards across the decks', () => {
    const stored = [
      { id: 'fret:6:D', due: now - 10 },
      { id: 'degree:1', due: now - 50 },
      { id: 'fret:6:C', due: now + 10 },
    ]
    const q = reviewQueue(stored, now, 8)
    expect(q.slice(0, 2)).toEqual(['degree:1', 'fret:6:D'])
    expect(q.slice(2)).toEqual([
      'fret:6:E',
      'formula:maj',
      'signature:C',
      'formula:7',
      'degree:5',
      'prog:1:' + DECKS.progression[0]!.slice(7),
      'fret:6:F',
      'formula:min',
    ])
  })

  it('serves only as many new cards as are left for the day', () => {
    expect(reviewQueue([], now, 3)).toEqual(['fret:6:C', 'formula:maj', 'signature:C'])
    expect(reviewQueue([], now, 0)).toEqual([])
  })
})
