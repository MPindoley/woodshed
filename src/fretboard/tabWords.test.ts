import { describe, expect, it } from 'vitest'
import type { TabCol } from './TabStaff'
import { tabWords } from './tabWords'

const rest: TabCol = { notes: [] }

describe('tabWords', () => {
  it('says each note’s beat, string and fret, and skips the empty steps', () => {
    const cols = [{ notes: [{ string: 1, text: '8' }] }, rest, { notes: [{ string: 1, text: '5' }] }]
    expect(tabWords(cols, 3, 12)).toEqual([
      'Beat 1: string 1 fret 8',
      'Beat 1, third triplet: string 1 fret 5',
    ])
    expect(tabWords(cols, 4, 16)[1]).toBe('Beat 1, third 16th: string 1 fret 5')
  })

  it('says the techniques in the order they are played', () => {
    const cols: TabCol[] = [
      { notes: [{ string: 2, text: '8', bend: 2, release: true, slur: { mark: 'p', to: 2 } }] },
      rest,
      { notes: [{ string: 2, text: '5', slur: { mark: '/', to: 2 } }] },
      rest,
      { notes: [{ string: 2, text: '7', bend: 1, vibrato: true }] },
    ]
    expect(tabWords(cols, 4, 16)).toEqual([
      'Beat 1: string 2 fret 8, bend up a whole step and release, pull off to fret 5',
      'Beat 1, third 16th: string 2 fret 5, slide to fret 7',
      'Beat 2: string 2 fret 7, bend up a half step, vibrato',
    ])
  })

  it('says the pick stroke, a scratch across muted strings, and the bar when there are several', () => {
    const chord = (text: string) => [3, 2].map((string) => ({ string, text }))
    const cols: TabCol[] = Array.from({ length: 32 }, (_, i) => ({
      notes: [],
      stroke: i % 2 ? 'up' : 'down',
    }))
    cols[1] = { notes: chord('9'), stroke: 'up' }
    cols[16] = { notes: chord('x'), stroke: 'down' }
    expect(tabWords(cols, 4, 16)).toEqual([
      'Bar 1, beat 1, second 16th, upstroke: string 3 fret 9; string 2 fret 9',
      'Bar 2, beat 1, downstroke: muted scratch on strings 3, 2',
    ])
    expect(tabWords([{ notes: [{ string: 4, text: 'x' }] }], 4, 16)).toEqual(['Beat 1: string 4 muted'])
  })
})
