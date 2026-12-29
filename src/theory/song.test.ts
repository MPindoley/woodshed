import { describe, expect, it } from 'vitest'
import {
  barTicks,
  chordAt,
  chordPlace,
  chordPlayed,
  playOrder,
  QUARTER,
  sectionsOf,
  timeline,
  type Song,
  type SongBar,
  type SongChord,
} from './song'

const bar = (patch: Partial<SongBar> = {}): SongBar => ({ time: [4, 4], chords: [], ...patch })
const play = (...bars: Partial<SongBar>[]) => playOrder(bars.map(bar))

describe('playOrder', () => {
  it('plays bars without repeats once', () => {
    expect(play({}, {}, {})).toEqual([0, 1, 2])
    expect(playOrder([])).toEqual([])
  })
  it('takes a repeat as many times as it says', () => {
    expect(play({}, { open: true }, { close: 2 }, {})).toEqual([0, 1, 2, 1, 2, 3])
    expect(play({ open: true, close: 3 }, {})).toEqual([0, 0, 0, 1])
  })
  it('goes back to the top, or to the end of the repeat before, without an open sign', () => {
    expect(play({}, { close: 2 }, {})).toEqual([0, 1, 0, 1, 2])
    expect(play({}, { close: 2 }, {}, { close: 2 }, {})).toEqual([0, 1, 0, 1, 2, 3, 2, 3, 4])
  })
  it('plays each ending on its pass', () => {
    expect(play({ open: true }, {}, { endings: [1], close: 2 }, { endings: [2] }, {})).toEqual([
      0, 1, 2, 0, 1, 3, 4,
    ])
    // Endings two bars long, and one shared by two passes.
    expect(
      play({ open: true }, { endings: [1, 2] }, { endings: [1, 2], close: 3 }, { endings: [3] }, {}),
    ).toEqual([0, 1, 2, 0, 1, 2, 0, 3, 4])
    // Three endings, each with its own sign.
    expect(
      play({ open: true }, { endings: [1], close: 3 }, { endings: [2], close: 3 }, { endings: [3] }),
    ).toEqual([0, 1, 0, 2, 0, 3])
  })
  it('starts afresh at the next repeat', () => {
    expect(
      play(
        { open: true },
        { endings: [1], close: 2 },
        { endings: [2] },
        { open: true },
        { endings: [1], close: 2 },
        { endings: [2] },
      ),
    ).toEqual([0, 1, 0, 2, 3, 4, 3, 5])
    expect(play({ open: true, close: 2 }, { open: true, close: 2 })).toEqual([0, 0, 1, 1])
  })
  it('always ends, whatever a file says', () => {
    expect(play({ close: 1e9 }).length).toBeLessThanOrEqual(4000)
  })
})

const song = (bars: Partial<SongBar>[], bpm = 120): Song => ({
  id: 's',
  title: 'S',
  source: 'typed',
  time: 0,
  key: { tonic: 'G', mode: 'major' },
  bpm,
  bars: bars.map(bar),
  tracks: [],
})

describe('timeline', () => {
  it('lays the bars end to end, in seconds', () => {
    expect(barTicks(bar({ time: [6, 8] }))).toBe(3 * QUARTER)
    const t = timeline(song([{}, { time: [6, 8] }, {}]), [0, 1, 0])
    expect(t.map((b) => [b.bar, b.start, b.length])).toEqual([
      [0, 0, 2],
      [1, 2, 1.5],
      [0, 3.5, 2],
    ])
  })
  it('keeps a bar’s own tempo when it comes round again, and slows everything down alike', () => {
    const s = song([{}, { bpm: 60 }, {}])
    expect(timeline(s, [0, 1, 2, 0]).map((b) => b.length)).toEqual([2, 4, 4, 2])
    expect(timeline(s, [0, 1], 0.5).map((b) => b.length)).toEqual([4, 8])
  })
})

describe('sectionsOf', () => {
  it('names the stretches between section marks', () => {
    expect(sectionsOf([bar(), bar({ section: 'Verse' }), bar(), bar({ section: 'Chorus' })])).toEqual([
      { name: 'Start', from: 0, to: 1 },
      { name: 'Verse', from: 1, to: 3 },
      { name: 'Chorus', from: 3, to: 4 },
    ])
    expect(sectionsOf([bar({ section: 'A' }), bar()])).toEqual([{ name: 'A', from: 0, to: 2 }])
    expect(sectionsOf([bar(), bar()])).toEqual([{ name: 'Start', from: 0, to: 2 }])
    expect(sectionsOf([])).toEqual([])
  })
})

describe('chordAt', () => {
  it('is the last chord at or before the tick, from an earlier bar when this one names none', () => {
    const one = { degree: '1', quality: 'maj', at: 0 } as const
    const four = { degree: '4', quality: 'maj', at: 2 * QUARTER } as const
    const bars = [bar({ chords: [one, four] }), bar()]
    expect(chordAt(bars, 0, QUARTER)).toBe(one)
    expect(chordAt(bars, 0, 2 * QUARTER)).toBe(four)
    expect(chordAt(bars, 1)).toBe(four)
    expect(chordAt([bar()], 0)).toBeUndefined()
  })
})

describe('the chord that goes on into a bar without one', () => {
  const [one, four, five, six] = ['1', '4', '5', '6'].map(
    (degree) => ({ degree, quality: 'maj', at: 0 }) as const,
  ) as [SongChord, SongChord, SongChord, SongChord]
  const written = (bars: SongBar[]) => bars.map((_, i) => chordAt(bars, i)?.degree)
  const played = (bars: SongBar[], order: readonly number[] = playOrder(bars)) =>
    order.map((_, step) => chordPlayed(bars, order, step)?.degree)

  // Three endings: two bars with one chord, two bars whose chord comes late, one bar without any.
  const endings = [
    bar({ open: true, chords: [one] }),
    bar({ chords: [four] }),
    bar({ endings: [1], chords: [five] }),
    bar({ endings: [1], close: 3 }),
    bar({ endings: [2] }),
    bar({ endings: [2], close: 3, chords: [six] }),
    bar({ endings: [3] }),
    bar(),
  ]
  it('comes from the bar before the first ending into every later one, on paper and as it is played', () => {
    expect(written(endings)).toEqual(['1', '4', '5', '5', '4', '6', '4', '4'])
    expect(playOrder(endings)).toEqual([0, 1, 2, 3, 0, 1, 4, 5, 0, 1, 6, 7])
    expect(played(endings)).toEqual(['1', '4', '5', '5', '1', '4', '4', '6', '1', '4', '4', '4'])
  })
  it('comes from the bar played before: from the end of a repeat into its start', () => {
    const bars = [bar({ chords: [one] }), bar({ open: true }), bar({ close: 2, chords: [five] }), bar()]
    expect(written(bars)).toEqual(['1', '1', '5', '5'])
    expect(played(bars)).toEqual(['1', '1', '5', '5', '5', '5'])
    // An ending that is played twice, around another one.
    const twice = [
      bar({ open: true, chords: [one] }),
      bar({ endings: [1, 3], close: 3, chords: [four] }),
      bar({ endings: [2], close: 3, chords: [five] }),
      bar(),
    ]
    expect(playOrder(twice)).toEqual([0, 1, 0, 2, 0, 1, 3])
    expect(played(twice).at(-1)).toBe('4')
  })
  it('is the one on paper where a run starts, or goes straight from an ending into the next', () => {
    expect(played(endings, [6, 7])).toEqual(['4', '4'])
    expect(played(endings, [3, 4])).toEqual(['5', '4'])
    expect(played([bar(), bar({ chords: [one] })])).toEqual([undefined, '1'])
  })
  it('goes on over a silent bar', () => {
    const bars = [
      bar({ chords: [one] }),
      bar({ silent: true }),
      bar(),
      bar({ chords: [{ ...four, at: QUARTER }] }),
    ]
    expect(written(bars)).toEqual(['1', '1', '1', '1'])
    expect(played(bars)).toEqual(['1', '1', '1', '1'])
  })
  it('comes from the ending before when a repeat has nothing else', () => {
    const bars = [
      bar({ chords: [four] }),
      bar({ open: true, endings: [1], close: 2, chords: [five] }),
      bar({ endings: [2] }),
    ]
    expect(written(bars)).toEqual(['4', '5', '5'])
    expect(played(bars)).toEqual(['4', '5', '5'])
  })
  it('says where it is written', () => {
    expect(chordPlace(endings, 6)).toEqual([1, 0])
    expect(chordPlace(endings, 1, -1)).toEqual([0, 0])
    expect(chordPlace([bar()], 0)).toBeUndefined()
  })
})
