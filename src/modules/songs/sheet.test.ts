import { describe, expect, it } from 'vitest'
import { QUARTER, type Song, type SongBeat, type SongNote } from '../../theory/song'
import { SONG } from '../../theory/song.fixture'
import {
  barWords,
  beams,
  beatName,
  layOut,
  nextOnString,
  goesOn,
  onsets,
  pulses,
  shownChords,
  tabNote,
  tuplets,
  voicesOf,
  xAt,
  type BarNeed,
} from './sheet'

const note = (string: number, fret: number, patch: Partial<SongNote> = {}): SongNote => ({
  string,
  fret,
  midi: 60,
  note: 'C',
  degree: '1',
  tech: [],
  ...patch,
})
/** Beats of these values one after another; negative ones are rests. */
const line = (values: number[], patch: Partial<SongBeat> = {}): SongBeat[] => {
  let at = 0
  return values.map((v) => {
    const [n, m] = patch.tuplet ?? [1, 1]
    const dur = ((4 * QUARTER) / Math.abs(v)) * (m / n)
    at += dur
    const value = Math.abs(v) as SongBeat['value']
    return { at: at - dur, dur, value, dots: 0, voice: 0, notes: v < 0 ? [] : [note(1, 5)], ...patch }
  })
}

describe('shownChords', () => {
  it('writes each chord as a number with its name, and keeps where and how it is hit', () => {
    const shown = shownChords(SONG, SONG.key)
    expect(shown[0]).toEqual([{ at: 0, number: '1', symbol: 'G' }])
    expect(shown[3]).toEqual([
      { at: 0, number: '57', symbol: 'D7' },
      { at: 2 * QUARTER, number: '1', symbol: 'G', hit: 'push' },
    ])
    expect(shown[6]).toEqual([{ at: 0, number: '1/3', symbol: 'G/B' }])
    expect(shown[7]).toEqual([])
  })
  it('counts a minor song from its relative major when asked', () => {
    const song: Song = {
      ...SONG,
      key: { tonic: 'E', mode: 'minor' },
      bars: [
        { time: [4, 4], chords: [{ degree: '1', quality: 'min', at: 0 }] },
        { time: [4, 4], chords: [{ degree: 'b6', quality: 'maj', at: 0, bass: '1' }] },
      ],
    }
    expect(shownChords(song, song.key).map((b) => b[0]!.number)).toEqual(['1-', 'b6/1'])
    const relative = shownChords(song, { tonic: 'G', mode: 'major' })
    expect(relative.map((b) => b[0]!.number)).toEqual(['6-', '4/6'])
    expect(relative.map((b) => b[0]!.symbol)).toEqual(['Em', 'C/E'])
  })
})

describe('goesOn', () => {
  it('is the chord a bar goes on with, at its start: into the second ending, the one before the first', () => {
    const bars = SONG.bars.map((b, i) => (i === 3 ? { ...b, chords: [] } : b))
    const shown = shownChords({ ...SONG, bars }, SONG.key)
    expect([0, 1, 2, 3, 4].map((i) => goesOn({ bars }, shown, i)?.number)).toEqual([
      undefined,
      '1',
      '4',
      '4',
      '4',
    ])
    // Struck in its own bar, not again here.
    expect(goesOn(SONG, shownChords(SONG, SONG.key), 6)).toEqual({ at: 0, number: '4', symbol: 'C' })
  })
})

describe('pulses', () => {
  it('starts a beam on each quarter, or on the groups of an 8th meter', () => {
    expect(pulses([4, 4])).toEqual([0, 960, 1920, 2880])
    expect(pulses([2, 2])).toEqual([0, 960, 1920, 2880])
    expect(pulses([6, 8])).toEqual([0, 1440])
    expect(pulses([12, 8])).toEqual([0, 1440, 2880, 4320])
    expect(pulses([7, 8])).toEqual([0, 960, 1920])
    expect(pulses([5, 8])).toEqual([0, 960])
    expect(pulses([1, 8])).toEqual([0])
  })
})

describe('beams', () => {
  it('joins 8ths and shorter inside a pulse', () => {
    expect(beams(line([8, 8, 8, 8, 4, 16, 16, 8]), [4, 4])).toEqual([
      [0, 1],
      [2, 3],
      [5, 6, 7],
    ])
  })
  it('stops at a rest, a quarter and a lone 8th', () => {
    expect(beams(line([8, -8, 8, 4, 8]), [4, 4])).toEqual([])
    expect(beams(line([-8, 16, 16, 16, 16, -8]), [4, 4])).toEqual([
      [1, 2],
      [3, 4],
    ])
  })
  it('keeps a triplet together over a beat', () => {
    const late = line([8, 8, 8], { tuplet: [3, 2] }).map((b) => ({ ...b, at: b.at + 480 }))
    expect(beams([...line([8]), ...late, { ...line([8])[0]!, at: 1440 }], [4, 4])).toEqual([[1, 2, 3]])
  })
  it('follows 6/8 and 7/8', () => {
    expect(beams(line([8, 8, 8, 8, 8, 8]), [6, 8])).toEqual([
      [0, 1, 2],
      [3, 4, 5],
    ])
    expect(beams(line([8, 8, 8, 8, 8, 8, 8]), [7, 8])).toEqual([
      [0, 1],
      [2, 3],
      [4, 5, 6],
    ])
  })
})

describe('tuplets', () => {
  it('closes a group when it fills its time', () => {
    expect(tuplets(line([8, 8, 8, 8, 8, 8], { tuplet: [3, 2] }))).toEqual([
      { from: 0, to: 2, ratio: [3, 2] },
      { from: 3, to: 5, ratio: [3, 2] },
    ])
    expect(tuplets(line([4, 8, 8, 4], { tuplet: [3, 2] }))).toEqual([
      { from: 0, to: 1, ratio: [3, 2] },
      { from: 2, to: 3, ratio: [3, 2] },
    ])
    expect(tuplets(line([16, 16, 16, 16, 16], { tuplet: [5, 4] }))).toEqual([
      { from: 0, to: 4, ratio: [5, 4] },
    ])
    expect(tuplets(line(Array(7).fill(16), { tuplet: [7, 4] }))).toEqual([{ from: 0, to: 6, ratio: [7, 4] }])
  })
  it('counts rests in, and leaves plain beats out', () => {
    const mixed = [...line([4]), ...line([-8, 8, 8], { tuplet: [3, 2] }), ...line([4])]
    expect(tuplets(mixed)).toEqual([{ from: 1, to: 3, ratio: [3, 2] }])
    expect(tuplets(line([4, 4]))).toEqual([])
  })
})

describe('onsets', () => {
  it('puts the voices on one time line', () => {
    const two = [...line([4, 4, 2]), ...line([2, 2], { voice: 1 })]
    expect(voicesOf(two).map((v) => v.length)).toEqual([3, 2])
    expect(onsets(two, [4, 4]).map((o) => [o.at, o.dur, o.beats.length])).toEqual([
      [0, 960, 2],
      [960, 960, 1],
      [1920, 1920, 2],
    ])
  })
  it('gives an empty bar one place', () => {
    expect(onsets([], [3, 4])).toEqual([{ at: 0, dur: 2880, beats: [] }])
  })
})

/** Bars of quarters, 36.3 px each at rest: 145 px of music and 20 of signs. */
const quarters = (count: number, patch: Partial<BarNeed> = {}): BarNeed[] =>
  Array.from({ length: count }, (_, bar) => ({
    bar,
    lead: 10,
    trail: 10,
    cols: [0, 1, 2, 3].map((q) => ({ at: q * QUARTER, dur: QUARTER, need: 12 })),
    ...patch,
  }))
const perLine = (lines: { bar: number }[][]) => lines.map((l) => l.map((b) => b.bar))

describe('layOut', () => {
  it('puts four bars on a wide line, two on a phone’s, one when it must, and fills the line', () => {
    expect(perLine(layOut(quarters(8), 900))).toEqual([
      [0, 1, 2, 3],
      [4, 5, 6, 7],
    ])
    expect(perLine(layOut(quarters(4), 350))).toEqual([
      [0, 1],
      [2, 3],
    ])
    expect(perLine(layOut(quarters(2), 250))).toEqual([[0], [1]])
    const [first] = layOut(quarters(8), 900)
    expect(first!.at(-1)!.x + first!.at(-1)!.w).toBeCloseTo(900)
    expect(first![1]!.x).toBeCloseTo(225)
  })
  it('never leaves three with more to come, but lets a section end on three', () => {
    expect(perLine(layOut(quarters(5), 550))).toEqual([
      [0, 1],
      [2, 3, 4],
    ])
  })
  it('starts a line with a section, and doesn’t pull a short end over the whole line', () => {
    const bars = quarters(6)
    bars[5]!.starts = true
    const lines = layOut(bars, 900)
    expect(perLine(lines)).toEqual([[0, 1, 2, 3], [4], [5]])
    expect(lines[1]![0]!.w).toBeLessThan(260)
  })
  it('squeezes a full bar no further than its frets need', () => {
    const run: BarNeed = {
      bar: 0,
      lead: 10,
      trail: 10,
      cols: Array.from({ length: 16 }, (_, i) => ({ at: i * 240, dur: 240, need: 14 })),
    }
    const [[tight]] = layOut([run], 260) as [[ReturnType<typeof layOut>[0][0]]]
    expect(tight.w).toBeCloseTo(260)
    expect(tight.cols.every((c) => c.w >= 14)).toBe(true)
    const [[wide]] = layOut([run], 200) as [[ReturnType<typeof layOut>[0][0]]]
    expect(wide.w).toBe(20 + 16 * 14)
  })
  it('keeps the clef’s room at the start of each line', () => {
    const lines = layOut(quarters(4), 450, 60)
    expect(perLine(lines)).toEqual([
      [0, 1],
      [2, 3],
    ])
    expect(lines[1]![0]!.cols[0]!.x).toBeCloseTo(60 + 10 + 6)
  })
})

describe('xAt', () => {
  it('finds a tick on its onset, between two, and after the last', () => {
    const bar = { bar: 0, x: 0, w: 100, cols: [col(0, 10), col(960, 50)] }
    expect(xAt(bar, 960)).toBe(50)
    expect(xAt(bar, 480)).toBe(30)
    expect(xAt(bar, 1920)).toBe(75)
  })
  const col = (at: number, x: number) => ({ at, x, w: 40 })
})

describe('tabNote', () => {
  it('writes the fret from the capo, a mute as x, and the marks', () => {
    expect(tabNote(note(3, 9), 0, 2)).toEqual({ string: 3, text: '7' })
    expect(tabNote(note(3, 9, { tech: ['mute'] }), 0)).toEqual({ string: 3, text: 'x' })
    expect(tabNote(note(2, 8, { tech: ['bend', 'release', 'vibrato'], bend: 2 }), 0)).toEqual({
      string: 2,
      text: '8',
      bend: 2,
      release: true,
      vibrato: true,
    })
    expect(tabNote(note(2, 5, { tech: ['slide-up'] }), 0).slur).toEqual({ mark: '/', to: 1 })
  })
  it('puts a tied note in parentheses over the bar line, and leaves it out inside the bar', () => {
    expect(tabNote(note(1, 5, { tied: true }), 0).text).toBe('(5)')
    expect(tabNote(note(1, 5, { tied: true }), 960).text).toBe('')
  })
  it('lets a bend held over a tie down on the tied note, and pushes a new one there', () => {
    const tied = (tech: SongNote['tech']) => note(3, 7, { tied: true, bend: 2, tech })
    expect(tabNote(tied(['release']), 0)).toEqual({ string: 3, text: '(7)', release: true })
    expect(tabNote(tied(['release']), 960)).toEqual({ string: 3, text: '', release: true })
    expect(tabNote(tied(['bend']), 0)).toEqual({ string: 3, text: '(7)', bend: 2, release: false })
  })
})

describe('nextOnString', () => {
  const bars = [
    [...line([2]), { ...line([2])[0]!, at: 1920, notes: [note(2, 7)] }],
    [{ ...line([1])[0]!, notes: [note(1, 8)] }],
  ]
  it('looks on in the bar, then in the next', () => {
    expect(nextOnString(bars, 0, 0, 2)).toMatchObject({ bar: 0, at: 1920 })
    expect(nextOnString(bars, 0, 0, 1)).toMatchObject({ bar: 1, at: 0, note: { fret: 8 } })
    expect(nextOnString(bars, 1, 0, 1)).toBeUndefined()
  })
})

describe('words', () => {
  it('counts in the bar’s own beats', () => {
    expect(beatName(0, [4, 4])).toBe('Beat 1')
    expect(beatName(QUARTER + 480, [4, 4])).toBe('Beat 2, third 16th')
    expect(beatName(QUARTER + 320, [4, 4])).toBe('Beat 2, second triplet')
    expect(beatName(5 * 480, [7, 8])).toBe('Beat 6')
    expect(beatName(QUARTER + 120, [4, 4])).toBe('After beat 2')
    expect(beatName(320, [7, 8])).toBe('After beat 1')
    expect(beatName(3 * QUARTER, [2, 2])).toBe('Beat 4')
  })
  it('says when a held bend is let down', () => {
    const notes = [note(3, 7, { tied: true, bend: 2, tech: ['release'] })]
    const track = { ...SONG.tracks[0]!, bars: [[{ ...line([1])[0]!, notes }]] }
    expect(barWords({ ...SONG, tracks: [track] }, 0, 0)).toEqual([
      'Beat 1: string 3 fret 7, let the bend down',
    ])
  })
  it('reads a bar of tab', () => {
    expect(barWords(SONG, 0, 0)).toEqual([
      'Beat 1: string 3 fret 0',
      'Beat 2: string 2 fret 0',
      'Beat 3: string 2 fret 3',
      'Beat 4: string 1 fret 3',
    ])
    expect(barWords(SONG, 0, 7)).toEqual(['Beat 3: string 3 fret 0'])
  })
  it('says where a slur goes, names pitches and drums, and says when a bar is empty', () => {
    const with1 = (kind: 'strings' | 'other' | 'drums', beats: SongBeat[]): Song => ({
      ...SONG,
      tracks: [{ name: 'x', kind, bars: [beats] }],
    })
    const slide = line([2, 2])
    slide[0]!.notes = [note(1, 5, { tech: ['slide-up'] })]
    slide[1]!.notes = [note(1, 7)]
    expect(barWords(with1('strings', slide), 0, 0)[0]).toBe('Beat 1: string 1 fret 5, slide to fret 7')
    const sung = line([1])
    sung[0]!.notes = [note(0, 0, { note: 'Bb', midi: 70 })]
    expect(barWords(with1('other', sung), 0, 0)).toEqual(['Beat 1: Bb4'])
    const beat = line([1])
    beat[0]!.notes = [note(0, 0, { midi: 36 }), note(0, 0, { midi: 42 })]
    expect(barWords(with1('drums', beat), 0, 0)).toEqual(['Beat 1: kick; hi-hat'])
    expect(barWords(with1('strings', []), 0, 0)).toEqual(['Nothing is struck in this bar'])
  })
})
