import { describe, expect, it } from 'vitest'
import { barTicks, chordAt, playOrder, QUARTER, sectionsOf, timeline, type Song, type SongBar } from './song'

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
