import { describe, expect, it } from 'vitest'
import type { SongBeat } from '../song'
import { piece, split, strummed, trackFromTab } from './track'

/** Six tab lines (the rest empty) and the signs under them, padded to `steps`. */
const tab = (steps: number, lines: string[], signs = '') =>
  [...lines, ...Array<string>(6 - lines.length).fill(''), signs].map((l) => l.padEnd(steps * 3, '-'))
/** `4. ` a dotted quarter, `r` a rest, `~` tied, `t` in a triplet; the fret, or a chord's from the low string. */
const say = (bars: readonly (readonly SongBeat[])[]) =>
  bars.map((beats) =>
    beats
      .map(
        (b) =>
          `${b.value}${'.'.repeat(b.dots)}${b.tuplet ? 't' : ''}:` +
          (b.notes.length ? (b.notes[0]!.tied ? '~' : '') + b.notes.map((n) => n.fret).join('+') : 'r'),
      )
      .join(' '),
  )
const G = { tonic: 'G', mode: 'major' } as const

describe('split', () => {
  it('cuts a span at the beats: whole beats from a beat, a half from beats 1 and 3', () => {
    expect(split(0, 16, 4)).toEqual([[0, 16]])
    expect(split(2, 6, 4)).toEqual([
      [2, 2],
      [4, 4],
    ])
    expect(split(0, 6, 4)).toEqual([
      [0, 4],
      [4, 2],
    ])
  })
  it('writes dots where they are easy to read: from beats 1 and 3 only', () => {
    expect(split(0, 6, 4, true)).toEqual([[0, 6]])
    expect(split(4, 6, 4, true)).toEqual([
      [4, 4],
      [8, 2],
    ])
    expect(split(0, 12, 4, true)).toEqual([[0, 12]])
    expect(split(0, 9, 3, true)).toEqual([[0, 9]])
  })
})

describe('trackFromTab', () => {
  const eighths = { key: G, step: 480 }

  it('writes notes on an 8th grid, each held to the next or to a rest sign', () => {
    const lines = tab(
      16,
      ['', '3-----------1--0', '', '0--------------------------0'],
      '---------r--------------------r',
    )
    const t = trackFromTab('Guitar', [{ bars: 2, tab: lines }], eighths)
    expect(t).toMatchObject({ name: 'Guitar', kind: 'strings', capo: 0 })
    expect(say(t.bars)).toEqual(['4.:0+3 8:r 8:1 8:0 4:~0', '8:~0 8:0 4:r 2:r'])
  })
  it('spells notes in the key and gives bends, slurs and strokes to the right beat', () => {
    // A bend held over the beat: struck once, its slur leaves from the last part.
    const lines = tab(8, ['', '---3b5------------1'], 'D--U--------------D')
    lines[2] = '0'.padEnd(24, '-')
    const [bar] = trackFromTab('Guitar', [{ bars: 1, tab: lines }], eighths).bars
    expect(bar!.map((b) => [b.at, b.dur, b.stroke])).toEqual([
      [0, 480, 'down'],
      [480, 480, 'up'],
      [960, 960, undefined],
      [1920, 960, undefined],
      [2880, 960, 'down'],
    ])
    expect(bar![1]!.notes[0]).toMatchObject({ note: 'D', degree: '5', bend: 2, tech: ['bend'] })
    expect(bar![2]!.notes[0]).toMatchObject({ note: 'D', tied: true, tech: [] })
    expect(bar![2]!.notes[0]!.bend).toBeUndefined()
    expect(bar![4]!.notes[0]).toMatchObject({ note: 'C', degree: '4' })

    const slide = tab(8, ['', '---3-------/---5'], '')
    slide[2] = '0'.padEnd(24, '-')
    const beats = trackFromTab('Guitar', [{ bars: 1, tab: slide }], eighths).bars[0]!
    expect(beats.map((b) => b.notes[0]!.tech)).toEqual([[], [], [], ['slide-up'], [], []])
  })
  it('writes a shuffle as triplets in 4/4 and as plain 8ths in 12/8', () => {
    const lines = tab(12, ['5-----8--5-----------8-----5'], '---------------r')
    const feel = { key: { tonic: 'A', mode: 'minor' } as const }
    expect(say(trackFromTab('G', [{ bars: 1, tab: lines }], { ...feel, step: 320 }).bars)).toEqual([
      '4t:5 8t:8 4t:5 8t:r 8t:r 4t:8 4:5',
    ])
    const slow = trackFromTab('G', [{ bars: 1, tab: lines }], { ...feel, step: 480, time: [12, 8] })
    expect(say(slow.bars)).toEqual(['4:5 8:8 4:5 8:r 8:r 4:8 4.:5'])
    expect(slow.bars[0]!.reduce((s, b) => s + b.dur, 0)).toBe(5760)
  })
  it('rests where a track has no tab, and joins the stretches', () => {
    const t = trackFromTab('Two', [{ bars: 2 }, { bars: 1, tab: tab(8, ['3']) }], eighths)
    expect(say(t.bars)).toEqual(['1:r', '1:r', '1:3'])
  })
  it('reads named lines with bar lines, the signs under them too', () => {
    const lines = ['e', 'B', 'G', 'D', 'A', 'E', ' '].map((n) => {
      const row =
        n === 'G' ? '0-----------0-----------' : n === ' ' ? 'D-----r-----U-----------' : '-'.repeat(24)
      return `${n}|${row}|${row}|`
    })
    const { bars } = trackFromTab('Guitar', [{ bars: 2, tab: lines }], eighths)
    expect(say(bars)).toEqual(Array(2).fill('4:0 4:r 2:0'))
    expect(bars[1]!.map((b) => b.stroke)).toEqual(['down', undefined, 'up'])
  })
  it('says which stretch does not fit its bars', () => {
    expect(() => trackFromTab('Guitar', [{ bars: 2, tab: tab(8, ['3']) }], eighths)).toThrow(
      'Guitar, stretch 1: 8 steps of tab for 2 bars of 8',
    )
  })
})

describe('strummed', () => {
  it('writes strums as tab: a downstroke takes the whole shape, an upstroke its top three strings', () => {
    const lines = strummed(['320003', 'D. DU r. .U'])
    expect(lines).toHaveLength(7)
    expect(lines[6]).toBe('D-----D--U--r--------U--')
    const [bar] = trackFromTab('Guitar', [{ bars: 1, tab: lines }], { key: G, step: 480 }).bars
    expect(bar!.map((b) => [b.value, b.stroke, b.notes.map((n) => n.fret).join('')])).toEqual([
      [4, 'down', '320003'],
      [8, 'down', '320003'],
      [8, 'up', '003'],
      [4, undefined, ''],
      [8, 'up', '003'],
    ])
  })
})

describe('piece', () => {
  it('lays chords, marks and tab over the same bars', () => {
    const song = piece({
      id: 'piece-x',
      title: 'X',
      level: 1,
      about: 'x',
      key: G,
      bpm: 80,
      step: 480,
      tracks: ['Guitar'],
      stretches: [
        {
          section: 'A',
          chart: '1 (4 5)',
          marks: { 0: { open: true }, 1: { close: 2 } },
          tabs: [tab(16, ['3'])],
        },
        { section: 'B', chart: '6-', tabs: [] },
      ],
    })
    expect(song.bars).toEqual([
      { time: [4, 4], section: 'A', open: true, chords: [{ degree: '1', quality: 'maj', at: 0 }] },
      {
        time: [4, 4],
        close: 2,
        chords: [
          { degree: '4', quality: 'maj', at: 0 },
          { degree: '5', quality: 'maj', at: 1920 },
        ],
      },
      { time: [4, 4], section: 'B', chords: [{ degree: '6', quality: 'min', at: 0 }] },
    ])
    expect(song).toMatchObject({ source: 'piece', time: 0, tracks: [{ bars: [{}, {}, {}] }] })
    expect(say(song.tracks[0]!.bars)).toEqual(['1:3', '1:~3', '1:r'])
  })
})
