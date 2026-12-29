import { describe, expect, it } from 'vitest'
import { charted, strumSemis } from '../audio/dsp/chords.fixture'
import { STYLES, type Style } from '../audio/styles'
import { playOrder, QUARTER, timeline, type Song, type SongBar } from '../theory/song'
import { SONG } from '../theory/song.fixture'
import { compSpans, judgeComp, spansHearing, type CompRun, type HeardStrum } from './comp'

/** A run at the song's own tempo from `t0`, after a bar of count-in. */
function runOf(song: Song, order: readonly number[], t0 = 10, style: Style = STYLES.pop): CompRun {
  const bars = timeline(song, order).map(({ start, length }, index) => ({ index, time: t0 + start, length }))
  return {
    song,
    order,
    style,
    bars: [{ index: -1, time: t0 - bars[0]!.length, length: bars[0]!.length }, ...bars],
  }
}
const at = (run: CompRun) =>
  compSpans(run).map((s) => [s.symbol, +(s.start - 10).toFixed(3), +(s.end - 10).toFixed(3)])

describe('the chords of a run, as long as each sounds', () => {
  // 96 bpm: a quarter is 0.625 s, a bar 2.5 s, an 8th 0.3125 s.
  it('starts a push an 8th early and rests in a silent bar', () => {
    expect(at(runOf(SONG, [3, 4, 5, 6, 7]))).toEqual([
      ['D7', 0, 0.938],
      ['G', 0.938, 2.5],
      ['Em', 2.5, 5],
      ['C', 5, 7.5],
      ['G/B', 7.5, 10],
    ])
  })
  it('strikes a pushed first chord in the count-in, as the band does', () => {
    const bars: SongBar[] = [{ time: [4, 4], chords: [{ degree: '1', quality: 'maj', at: 0, hit: 'push' }] }]
    expect(at(runOf({ ...SONG, bars }, [0]))).toEqual([['G', -0.313, 2.5]])
  })
  it('plays repeats and endings as written: 1 4 5, 1 4 5 1 …', () => {
    const spans = compSpans(runOf(SONG, playOrder(SONG.bars)))
    expect(spans.map((s) => s.number)).toEqual(['1', '4', '57', '1', '4', '57', '1', '6-', '4', '1/3'])
    expect(spans.map((s) => s.bar)).toEqual([0, 1, 2, 0, 1, 3, 3, 4, 5, 6])
  })
  it('goes on with the chord before in a bar without one, also when the run starts there', () => {
    const bars: SongBar[] = SONG.bars.map((b, i) => (i === 5 ? { ...b, chords: [] } : b))
    expect(at(runOf({ ...SONG, bars }, [4, 5, 6]))).toEqual([
      ['Em', 0, 5],
      ['G/B', 5, 7.5],
    ])
    expect(at(runOf({ ...SONG, bars }, [5, 6]))).toEqual([
      ['Em', 0, 2.5],
      ['G/B', 2.5, 5],
    ])
  })
  it('goes on into a later ending with the chord before the first, as the band does', () => {
    const bars: SongBar[] = SONG.bars.map((b, i) => (i === 0 || i === 3 ? { ...b, chords: [] } : b))
    const symbols = (order: readonly number[], from = bars) =>
      compSpans(runOf({ ...SONG, bars: from }, order)).map((s) => `${s.symbol} ${s.step}`)
    expect(symbols([0, 1, 2, 0, 1, 3, 4])).toEqual(['C 1', 'D7 2', 'C 4', 'Em 6'])
    // A loop of the endings alone, and a silent bar before the one without a chord.
    expect(symbols([2, 3])).toEqual(['D7 0', 'C 1'])
    const rests = bars.map((b, i) => (i === 4 ? { time: b.time, chords: [], silent: true as const } : b))
    expect(symbols([1, 4, 3], rests)).toEqual(['C 0', 'C 2'])
  })
  it('numbers a minor song from where the player counts', () => {
    const song: Song = {
      ...SONG,
      key: { tonic: 'E', mode: 'minor' },
      bars: [{ time: [4, 4], chords: [{ degree: '1', quality: 'min', at: 0 }] }],
    }
    const run = runOf(song, [0])
    expect(compSpans(run)[0]).toMatchObject({ symbol: 'Em', number: '1-' })
    expect(compSpans({ ...run, from: { tonic: 'G', mode: 'major' } })[0]).toMatchObject({
      symbol: 'Em',
      number: '6-',
    })
  })
})

const SHAPE: Record<string, string> = {
  G: '320003',
  C: 'x32010',
  D7: 'xx0212',
  Em: '022000',
  'G/B': 'x20003',
}
const semis = Object.fromEntries(Object.entries(SHAPE).map(([s, c]) => [s, strumSemis(charted(c))]))
const ORDER = [0, 1, 2, 0, 1, 3, 4, 5]

interface Playing {
  strums: HeardStrum[]
  hits: number[]
}
/** Every strum put to the chords, as the page does while they come in, and the run judged. */
function judge(run: CompRun, { strums, hits }: Playing, timed: boolean) {
  const spans = compSpans(run)
  const heard = spans.map(() => false)
  for (const s of strums) for (const i of spansHearing(spans, s, heard)) heard[i] = true
  return { ...judgeComp(run, { heard, hits }, timed), heard }
}

/** Strums on every 8th, moved by `off(i)` ms, each with the chord `play` picks (null: that strum isn't played). */
function strummed(
  run: CompRun,
  off: (i: number, chordStart: boolean) => number = () => 0,
  play: (symbol: string, i: number) => string | null = (s) => s,
): Playing {
  const spans = compSpans(run)
  const eighths = Math.round((run.bars.at(-1)!.time + 2.5 - 10) / 0.3125)
  const strums = Array.from({ length: eighths }, (_, i) => 10 + i * 0.3125).flatMap((t, i) => {
    const span = spans.find((s) => t >= s.start - 1e-6 && t < s.end - 1e-6)
    const symbol = span && play(span.symbol, i)
    const start = !!span && Math.abs(span.start - t) < 1e-6
    const ms = off(i, start)
    return symbol && !Number.isNaN(ms) ? [{ t: t + ms / 1000, semis: semis[symbol]! }] : []
  })
  return { strums, hits: strums.map((s) => s.t) }
}
/** Offsets like a hand's: spread over ±`ms`. */
const wobble = (ms: number) => (i: number) => ms * Math.sin(i * i + 1)

describe('what the mic heard of a run', () => {
  const run = runOf(SONG, ORDER)

  it('passes good playing: every chord, the strums within 30 ms', () => {
    const r = judge(run, strummed(run, wobble(20)), true)
    expect(r).toMatchObject({ pass: true, onTime: 64, strums: 64 })
    expect(r.heard).toEqual(new Array(9).fill(true))
    expect(r.work).toBeUndefined()
  })
  it('passes one strum a chord, left to ring', () => {
    const r = judge(
      run,
      strummed(run, (_, start) => (start ? 0 : NaN)),
      true,
    )
    expect(r.strums).toBe(9)
    expect(r.pass).toBe(true)
  })
  it('counts the strings of one slow strum as one strum', () => {
    const heard = strummed(run)
    const hits = heard.hits.flatMap((t) => [t, t + 0.055])
    expect(judge(run, { ...heard, hits }, true)).toMatchObject({ pass: true, strums: 64 })
  })
  it('is unsure of sloppy time, right chords', () => {
    const r = judge(run, strummed(run, wobble(110)), true)
    expect(r.pass).toBe(false)
    expect(r.heard.every(Boolean)).toBe(true)
    expect(r.work).toEqual({ on: 'uneven' })
  })
  it('says a run ahead of the band rushed, and one behind it dragged', () => {
    expect(
      judge(
        run,
        strummed(run, () => -70),
        true,
      ),
    ).toMatchObject({
      pass: false,
      onTime: 0,
      work: { on: 'rush', ms: -70 },
    })
    expect(
      judge(
        run,
        strummed(run, () => 60),
        true,
      ).work,
    ).toEqual({ on: 'drag', ms: 60 })
  })
  it('names the change that is late', () => {
    // Every change to the 4 comes 120 ms late, and the next strums hurry to catch up; the rest is steady.
    const spans = compSpans(run)
    const late = strummed(run, (i) => {
      const t = 10 + i * 0.3125
      const four = spans.find((s) => s.symbol === 'C' && t >= s.start - 1e-6 && t < s.start + 1.5)
      return four ? 120 : 0
    })
    expect(judge(run, late, true).work).toMatchObject({ on: 'late', chord: { number: '4' }, ms: 120 })
  })
  it('isn’t sure of a wrong chord, and names it: a minor 1, or the 4 never played', () => {
    const minor = strumSemis(charted('355333')) // Gm
    const wrong = strummed(run, () => 0)
    const spans = compSpans(run)
    const r = judge(
      run,
      {
        ...wrong,
        strums: wrong.strums.map((s) =>
          spans.some((x) => x.symbol === 'G' && s.t >= x.start - 1e-6 && s.t < x.end - 1e-6)
            ? { ...s, semis: minor }
            : s,
        ),
      },
      true,
    )
    expect(r.pass).toBe(false)
    expect(r.heard).toEqual([false, true, true, false, true, true, false, true, true])
    expect(r.work).toMatchObject({ on: 'chord', chord: { number: '1' } })
    const stuck = judge(run, strummed(run, () => 0, () => 'G'), true) // prettier-ignore
    expect(stuck.heard.filter(Boolean)).toHaveLength(3)
    expect(stuck.pass).toBe(false)
  })
  it('forgives one chord in ten', () => {
    const long = runOf(SONG, [...ORDER, ...ORDER])
    const miss = strummed(long, undefined, (s, i) => (i < 8 ? null : s))
    const r = judge(long, miss, true)
    expect(r.heard.filter((x) => !x)).toHaveLength(1)
    expect(r.pass).toBe(true)
  })
  it('never passes silence', () => {
    expect(judge(run, { strums: [], hits: [] }, true)).toMatchObject({
      pass: false,
      strums: 0,
      work: { on: 'silence' },
    })
  })
  it('leaves the time to the player until latency is calibrated', () => {
    const r = judge(run, strummed(run), false)
    expect(r.heard.every(Boolean)).toBe(true)
    expect(r).toMatchObject({ pass: false, onTime: null, work: { on: 'latency' } })
  })
  it('never passes a run the band bled into: the mic heard the count-in’s clicks', () => {
    const heard = strummed(run)
    const clicks = [0, 1, 2, 3].map((b) => 7.5 + b * 0.625 + 0.012)
    expect(judge(run, { ...heard, hits: [...clicks, ...heard.hits] }, true)).toMatchObject({
      pass: false,
      onTime: null,
      work: { on: 'band' },
    })
    // The band alone: its bass is no chord, its drums are on the grid.
    const bass = { strums: [{ t: 10, semis: strumSemis([31]) }], hits: [...clicks, ...heard.hits] }
    const r = judge(run, bass, true)
    expect(r.pass).toBe(false)
    expect(r.heard.some(Boolean)).toBe(false)
  })
  it('takes a hand tapping along with the count-in for a hand', () => {
    const heard = strummed(run)
    const taps = [0.01, 0.648, 1.231, 1.88].map((t) => 7.5 + t)
    expect(judge(run, { ...heard, hits: [...taps, ...heard.hits] }, true).pass).toBe(true)
  })
  it('leaves out what is played after the end and in a silent bar', () => {
    const quiet = runOf(SONG, [6, 7])
    const heard = strummed(quiet)
    const r = judge(quiet, { ...heard, hits: [...heard.hits, 12.6, 13.05, 15.2] }, true)
    expect(r).toMatchObject({ pass: true, strums: 8 })
  })
  it('takes a strum an 8th ahead for the chord it leads into', () => {
    const spans = compSpans(run)
    expect(spansHearing(spans, { t: spans[1]!.start - 0.3, semis: semis.C! })).toEqual([1])
    expect(spansHearing(spans, { t: spans[1]!.start - 0.3, semis: semis.G! })).toEqual([0])
    expect(spansHearing(spans, { t: spans[1]!.start + 0.3, semis: semis.G! })).toEqual([])
  })
})

describe('the grid a strum is timed on', () => {
  const one = (time: SongBar['time'], bpm: number): Song => ({
    ...SONG,
    bpm,
    bars: [{ time, chords: [{ degree: '1', quality: 'maj', at: 0 }] }],
  })
  const hitsAt = (run: CompRun, ticks: number[]) => {
    const tick = run.bars[1]!.length / ((run.song.bars[0]!.time[0] * 4 * QUARTER) / run.song.bars[0]!.time[1])
    return judgeComp(run, { heard: [], hits: ticks.map((x) => 10 + x * tick) }, true).onTime
  }
  it('is 16ths, with their swing where the style swings, and triplets in a shuffle', () => {
    // 60 bpm: a quarter is a second, so what is off the grid is well over 30 ms off.
    expect(hitsAt(runOf(one([4, 4], 60), [0], 10, STYLES.pop), [0, 480, 720, 1280])).toBe(3)
    expect(hitsAt(runOf(one([4, 4], 60), [0], 10, STYLES.shuffle), [0, 640, 960, 1440])).toBe(3)
    // Neo-soul: the second 16th comes 30% of a 16th late (72 ticks).
    expect(hitsAt(runOf(one([4, 4], 60), [0], 10, STYLES.neoSoul), [0, 312, 480, 240])).toBe(3)
  })
  it('is 16ths in 6/8 and 12/8 too, whatever the style, and is cut to an odd meter', () => {
    expect(hitsAt(runOf(one([6, 8], 90), [0], 10, STYLES.pop68), [0, 480, 720, 1440, 1600])).toBe(4)
    expect(hitsAt(runOf(one([12, 8], 84), [0], 10, STYLES.slowBlues), [0, 960, 1440, 3600, 3680])).toBe(4)
    expect(hitsAt(runOf(one([6, 8], 60), [0], 10, STYLES.funk), [0, 480, 320, 2400])).toBe(3)
    expect(hitsAt(runOf(one([7, 8], 60), [0], 10, STYLES.pop), [0, 480, 2880, 320])).toBe(3)
  })
  it('is the band’s own where 16ths would come too close to miss', () => {
    // 160 bpm: a 16th is 94 ms.
    expect(hitsAt(runOf(one([4, 4], 160), [0], 10, STYLES.pop), [0, 480, 720, 960])).toBe(3)
  })
  it('passes the 16ths he strums over a band that plays 8ths', () => {
    const song: Song = { ...SONG, bpm: 76 }
    const run = runOf(song, [0, 1, 2])
    const beat = 60 / 76
    // D  DUD UDU: 1 2 & a, 3 e &, 4 & a.
    const hits = run.bars
      .slice(1)
      .flatMap((b) => [0, 1, 1.5, 1.75, 2.25, 2.5, 3, 3.5, 3.75].map((x) => b.time + x * beat))
    const r = judgeComp(run, { heard: compSpans(run).map(() => true), hits }, true)
    expect(r).toMatchObject({ pass: true, onTime: 27, strums: 27 })
  })
  it('has the chord’s own place in it: a push on the last triplet of a shuffle, an 8th ahead in even time', () => {
    const song = one([4, 4], 60)
    const bars: SongBar[] = [
      {
        ...song.bars[0]!,
        chords: [song.bars[0]!.chords[0]!, { degree: '4', quality: 'maj', at: 1920, hit: 'push' }],
      },
    ]
    // At 60 bpm the chord on beat 3 is due at 12 s.
    const starts = (style: Style) => compSpans(runOf({ ...song, bars }, [0], 10, style)).map((s) => s.start)
    expect(starts(STYLES.shuffle)[1]).toBeCloseTo(12 - 1 / 3)
    expect(starts(STYLES.slowBlues)[1]).toBeCloseTo(12 - 1 / 3)
    expect(starts(STYLES.pop)[1]).toBeCloseTo(11.5)
    expect(hitsAt(runOf({ ...song, bars }, [0], 10, STYLES.shuffle), [1600])).toBe(1)
  })
})
