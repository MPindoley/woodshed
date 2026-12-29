// "Comp this chart": what the mic heard of a song's chords played along with its band.
import { chordHeard } from '../audio/dsp/chords'
import type { Style } from '../audio/styles'
import { median, ON_TIME_MS } from '../audio/timing'
import { realize, renumber, type RealizedChord } from '../theory/numbers'
import {
  barTicks,
  chordAt,
  inThrees,
  pushTicks,
  QUARTER,
  type Song,
  type SongBar,
  type SongChord,
} from '../theory/song'
import type { Key } from '../theory/types'
import type { Bar } from './take'

/** The mic passes a run with these shares of its chords heard and of its strums on time. */
const CHORDS = 0.9
const STRUMS = 0.8

export interface CompRun {
  song: Song
  /** The written bars in the order played. */
  order: readonly number[]
  /** As the band played them, on the audio clock: `index` is the place in `order`, -1 the count-in. */
  bars: readonly Bar[]
  /** The band's grid. */
  style: Pick<Style, 'steps' | 'swing'>
  /** Where the numbers count from: the song's own key without it. */
  from?: Key
}

/** A chord of the run, from where it is struck to the next one. */
export interface CompSpan extends RealizedChord {
  /** Its place in `order`, its written bar, and its place in the bar's chords (-1: written before the run began). */
  step: number
  bar: number
  chord: number
  hit?: SongChord['hit']
  start: number
  end: number
  /** An 8th at its tempo, in seconds: a strum this far ahead can already be this chord. */
  lead: number
}

const EIGHTH = QUARTER / 2
/** The run's bars that were played, each with its written bar and the seconds a tick takes. */
const played = ({ song, order, bars }: CompRun) =>
  bars
    .filter((b) => b.index >= 0 && b.index < order.length)
    .map((b) => {
      const written = song.bars[order[b.index]!]!
      return { ...b, written, end: b.time + b.length, tick: b.length / barTicks(written) }
    })

/** The chords of a run, each as long as it sounds. A silent bar has none. */
export function compSpans(run: CompRun): CompSpan[] {
  const { song, order } = run
  const { tonic } = run.from ?? song.key
  const bars = played(run)
  const spans: CompSpan[] = []
  let sounding: CompSpan | null = null
  let going: SongChord | undefined
  for (const { index, time, end, tick, written } of bars) {
    if (written.silent) {
      sounding = null
      going = undefined
      continue
    }
    const bar = order[index]!
    const strike = (c: SongChord, chord: number) => {
      const start = time + (c.at - (c.hit === 'push' ? pushTicks(written, run.style.steps) : 0)) * tick
      if (sounding) sounding.end = start
      const [named] = realize(renumber([[c]], song.key.tonic, tonic)[0]!, tonic)
      const place = { step: index, bar, chord, start, end, lead: EIGHTH * tick }
      sounding = { ...named!, ...place, ...(c.hit && { hit: c.hit }) }
      spans.push(sounding)
    }
    // The run starts, or comes back from a silent bar, on a chord written further back.
    const on = chordAt(song.bars, bar)
    if (!on) sounding = null // no chord yet, on any pass
    if (on && on !== going && on !== written.chords[0]) strike({ ...on, at: 0, hit: undefined }, -1)
    written.chords.forEach(strike)
    going = written.chords.at(-1) ?? on
    if (sounding) (sounding as CompSpan).end = end
  }
  return spans
}

/** A strum the mic analysed: its attack, moved back by the latency, and its semitone spectrum. */
export interface HeardStrum {
  t: number
  semis: readonly number[]
}

/**
 * The places in `spans` whose chord this strum is, leaving out those heard `already`. Just ahead of a change it can be the
 * chord it leads into.
 */
export const spansHearing = (
  spans: readonly CompSpan[],
  { t, semis }: HeardStrum,
  already: readonly boolean[] = [],
): number[] =>
  spans.flatMap((s, i) => {
    if (already[i] || t < s.start - s.lead || t >= s.end) return []
    const others = spans.filter((o) => o.symbol !== s.symbol)
    return chordHeard(semis, s, others) ? [i] : []
  })

export interface CompHeard {
  /** Per span of `compSpans`: a strum in it was its chord. */
  heard: readonly boolean[]
  /** Every pick attack, moved back by the latency. */
  hits: readonly number[]
}

/** The one thing to work on. `latency` and `band`: why the mic couldn't judge the time. */
export type CompWork =
  | { on: 'silence' | 'band' | 'latency' | 'uneven' }
  | { on: 'chord'; chord: CompSpan }
  | { on: 'late'; chord: CompSpan; ms: number }
  | { on: 'rush' | 'drag'; ms: number }

export interface CompResult {
  pass: boolean
  /** Chords heard, of how many. Not heard is never wrong: the player grades. */
  chords: number
  of: number
  strums: number
  /** Strums within ±30 ms of the grid; null when the mic couldn't judge the time. */
  onTime: number | null
  /** The median offset on the changes; null when none was near one. */
  ms: number | null
  work?: CompWork
}

/** The strings of one slow strum can set off two attacks. */
const ONE_STRUM = 0.07
/** How far from a change a strum still belongs to it. */
const REACH = 0.25

const SIXTEENTH = QUARTER / 4
/** A grid closer than this in seconds (16ths over 150 bpm) would find any strum on time. */
const CLOSEST = 0.1

/** How far apart a strum can be on time: 16ths, whatever the band plays, but its own triplets where it swings. */
function stepOf(bar: SongBar, tick: number, steps: number): number {
  const own = inThrees(bar) ? EIGHTH : QUARTER / steps
  const swung = steps === 3 && !inThrees(bar)
  return swung || SIXTEENTH * tick < CLOSEST ? own : SIXTEENTH
}

/** Every moment a strum can be on time: the grid's steps, and where the chords are struck. */
function gridOf(run: CompRun, spans: readonly CompSpan[]): number[] {
  const { steps, swing } = run.style
  const bars = played(run)
  const steady = bars.flatMap(({ time, tick, written }) => {
    const step = stepOf(written, tick, steps)
    const late = inThrees(written) ? 0 : swing
    return Array.from(
      { length: Math.ceil(barTicks(written) / step) },
      (_, k) => time + (k + (k % 2 ? late : 0)) * step * tick,
    )
  })
  return [...steady, ...spans.map((s) => s.start), ...bars.slice(-1).map((b) => b.end)]
}

/** Signed seconds from `t` to the nearest of these times. */
const nearest = (times: readonly number[], t: number) =>
  times.reduce((best, x) => (Math.abs(t - x) < Math.abs(best) ? t - x : best), Infinity)

/**
 * The mic heard the count-in's own clicks, so it hears the band: attacks on every beat, all off by the same few ms, as no
 * hand plays them.
 */
function bandBleeds({ bars, song, order }: CompRun, hits: readonly number[]): boolean {
  const count = bars.find((b) => b.index < 0)
  const first = song.bars[order[0]!]
  if (!count || !first) return false
  // The clicks between dotted quarters are softer: the mic may miss them.
  const [beats] = first.time
  const clicks = inThrees(first) && beats > 3 ? beats / 3 : beats
  const off = Array.from(
    { length: clicks },
    (_, b) => -nearest(hits, count.time + (b * count.length) / clicks),
  )
  return Math.max(...off.map(Math.abs)) < 0.1 && Math.max(...off) - Math.min(...off) < 0.01
}

/**
 * What the mic heard of a run. It passes when 90% of the chords were heard and 80% of the strums landed within ±30 ms of
 * the band's grid. Time counts only once latency is calibrated (`timed`), and not when the mic heard the band too: then
 * the player grades it.
 */
export function judgeComp(run: CompRun, { heard, hits }: CompHeard, timed: boolean): CompResult {
  const spans = compSpans(run)
  const missed = spans.filter((_, i) => !heard[i])

  const bars = played(run)
  const grid = gridOf(run, spans)
  const from = (bars[0]?.time ?? 0) - (spans[0]?.lead ?? 0) / 2
  const struck = [...hits]
    .sort((a, b) => a - b)
    .filter((t) => {
      const bar = bars.findLast((b) => b.time <= t) ?? bars[0]
      return !!bar && t >= from && t < bar.end && !bar.written.silent
    })
    .reduce<number[]>((out, t) => (t - (out.at(-1) ?? -1) < ONE_STRUM ? out : [...out, t]), [])
  const onTime = struck.filter((t) => Math.abs(nearest(grid, t)) * 1000 <= ON_TIME_MS).length

  // How each change was met: by the strum nearest to it.
  const changes = spans
    .filter((s, i) => s.symbol !== spans[i - 1]?.symbol)
    .map((s) => ({ s, off: -nearest(struck, s.start) }))
    .filter(({ s, off }) => Math.abs(off) <= Math.min(REACH, (s.end - s.start) / 2))
    .map(({ s, off }) => ({ s, ms: Math.round(off * 1000) }))
  const ms = changes.length ? Math.round(median(changes.map((c) => c.ms))) : null

  const bleeds = bandBleeds(run, hits)
  const work = (): CompWork | undefined => {
    if (!struck.length) return { on: 'silence' }
    if (bleeds) return { on: 'band' }
    if (spans.length - missed.length < CHORDS * spans.length) {
      const times = (s: CompSpan) => missed.filter((m) => m.symbol === s.symbol).length
      return { on: 'chord', chord: missed.reduce((a, b) => (times(b) > times(a) ? b : a)) }
    }
    if (!timed) return { on: 'latency' }
    if (onTime >= STRUMS * struck.length) return undefined
    const late = changes
      .map(({ s }) => ({
        chord: s,
        ms: median(changes.filter((c) => c.s.symbol === s.symbol).map((c) => c.ms)),
      }))
      .filter((c) => c.ms > ON_TIME_MS + Math.max(0, ms ?? 0))
    // One chord stands out only where the rest is mostly steady.
    if (late.length && 2 * onTime >= struck.length)
      return { on: 'late', ...late.reduce((a, b) => (b.ms > a.ms ? b : a)) }
    const side = Math.sign(ms ?? 0)
    if (ms !== null && changes.filter((c) => side * c.ms > ON_TIME_MS).length >= 0.75 * changes.length)
      return { on: side < 0 ? 'rush' : 'drag', ms }
    return { on: 'uneven' }
  }
  const todo = work()
  return {
    pass: !todo && spans.length > 0,
    chords: spans.length - missed.length,
    of: spans.length,
    strums: struck.length,
    onTime: timed && !bleeds ? onTime : null,
    ms,
    ...(todo && { work: todo }),
  }
}
