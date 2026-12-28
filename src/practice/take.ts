import { heardName } from '../audio/check'
import { median } from '../audio/timing'
import type { RealizedChord } from '../theory/numbers'
import { noteRole, type HeardRole } from '../theory/solo'
import type { Key } from '../theory/types'

/** A style's grid: beats per bar, grid steps per beat, and how late every second step lands (fraction of a step). */
export interface Feel {
  beats: number
  steps: number
  swing: number
}

/** A bar the band played: `index` counts from 0 at the take's first bar; times are on the audio clock. */
export interface Bar {
  index: number
  time: number
  length: number
}

/** A picked note, its start and end on the audio clock (already moved back by the latency). */
export interface Played {
  midi: number
  start: number
  end: number
}

/** One analysis hop: level, pitch as fractional MIDI (null when unvoiced) and whether a pick landed in it. */
export interface TakeFrame {
  t: number
  rms: number
  pitch: number | null
  onset: boolean
}

export interface Take {
  key: Key
  chart: RealizedChord[][]
  feel: Feel
  /** The bars played, in order and back to back. */
  bars: Bar[]
  notes: Played[]
  frames: TakeFrame[]
  /** Latency is calibrated, so timing can be scored. */
  timed: boolean
}

export interface PlacedNote extends Played, HeardRole {
  /** Position in `take.bars`. */
  bar: number
  chord: RealizedChord
  /** Against the nearest grid step. */
  offsetMs: number
  /** The nearest grid step is beat 1 or 3 (beat 1 in 2-beat bars). */
  strong: boolean
}

export const stepLength = (take: Take, i: number) =>
  take.bars[i]!.length / (take.feel.beats * take.feel.steps)

/** Position in `take.bars` of the bar sounding at `t` (the first or last bar outside them). */
export function barIndex(take: Take, t: number) {
  const i = take.bars.findLastIndex((b) => b.time <= t + 1e-9)
  return Math.max(0, i)
}

/** The chord sounding at `t` in bar `i`. */
export function chordAt(take: Take, i: number, t: number): RealizedChord {
  const bar = take.bars[i]!
  const chords = take.chart[bar.index % take.chart.length]!
  const k = Math.floor(((t - bar.time) / bar.length) * chords.length)
  return chords[Math.min(chords.length - 1, Math.max(0, k))]!
}

/** A note against the grid: the nearest step (a note just ahead of a downbeat belongs to the next bar) and its chord there. */
export function place(take: Take, note: Played): PlacedNote {
  const { beats, steps, swing } = take.feel
  let i = barIndex(take, note.start)
  const bar = take.bars[i]!
  const step = stepLength(take, i)
  const at = (k: number) => bar.time + k * step + (k % 2 ? swing * step : 0)
  let k = Math.round((note.start - bar.time) / step)
  k = [k - 1, k, k + 1]
    .filter((x) => x >= 0 && x <= beats * steps)
    .reduce((a, b) => (Math.abs(at(b) - note.start) < Math.abs(at(a) - note.start) ? b : a))
  const offsetMs = (note.start - at(k)) * 1000
  if (k === beats * steps && i + 1 < take.bars.length) {
    i++
    k = 0
  }
  const beat = k / steps
  const strong = k % steps === 0 && (beat === 0 || (beats === 4 && beat === 2))
  const chord = chordAt(take, i, take.bars[i]!.time + (k === 0 ? 0 : k * stepLength(take, i)))
  return { ...note, ...noteRole(note.midi, chord, take.key), bar: i, chord, offsetMs, strong }
}

export const placeNotes = (take: Take) => take.notes.map((n) => place(take, n))

export interface Change {
  /** Position in `take.bars`. */
  bar: number
  time: number
  chord: RealizedChord
  /** Which pass through the chart. */
  chorus: number
}

/** Every chord start where the chord changes (and the take's first chord). */
export function changes(take: Take): Change[] {
  const out: Change[] = []
  let last = ''
  take.bars.forEach((bar, i) => {
    const chords = take.chart[bar.index % take.chart.length]!
    chords.forEach((chord, k) => {
      if (chord.symbol === last) return
      last = chord.symbol
      const time = bar.time + (k * bar.length) / chords.length
      out.push({ bar: i, time, chord, chorus: Math.floor(bar.index / take.chart.length) })
    })
  })
  return out
}

export interface Landing {
  change: Change
  /** The note sounding at the downbeat, if any. */
  note: PlacedNote | null
  /** That note over the new chord. */
  role: HeardRole | null
  landed: boolean
}

/**
 * At each change, the note sounding at its downbeat: picked within one grid step of it, or held through it. A slide
 * into the chord counts by where it arrives: a note a half step off that moves to a chord tone within a grid step.
 */
export function landings(take: Take, placed: PlacedNote[]): Landing[] {
  return changes(take).map((change) => {
    const step = stepLength(take, change.bar)
    const near = placed
      .filter((p) => Math.abs(p.start - change.time) <= step + 1e-9)
      .sort((a, b) => Math.abs(a.start - change.time) - Math.abs(b.start - change.time))[0]
    const tone = (p: PlacedNote) => noteRole(p.midi, change.chord, take.key).role === 'chord'
    const slid =
      near &&
      !tone(near) &&
      placed.find(
        (p) =>
          p.start > near.start &&
          p.start - near.start <= step + 1e-9 &&
          Math.abs(p.midi - near.midi) === 1 &&
          tone(p),
      )
    const note = slid || near || placed.findLast((p) => p.start < change.time && p.end > change.time) || null
    const role = note && noteRole(note.midi, change.chord, take.key)
    return { change, note, role, landed: role?.role === 'chord' }
  })
}

export interface Readout {
  notes: number
  /** Notes on beats 1 and 3 that were chord tones. */
  strong: { chord: number; of: number }
  perBar: number
  /** The lowest and highest note, spelled as the chords under the take spell them. */
  range: { low: string; high: string } | null
  /** Median offset from the grid; null until latency is calibrated. */
  timingMs: number | null
  landed: { x: number; y: number }
}

export function readout(take: Take, placed: PlacedNote[]): Readout {
  const strong = placed.filter((p) => p.strong)
  const midis = placed.map((p) => p.midi)
  const l = landings(take, placed)
  return {
    notes: placed.length,
    strong: { chord: strong.filter((p) => p.role === 'chord').length, of: strong.length },
    perBar: take.bars.length ? placed.length / take.bars.length : 0,
    range: midis.length
      ? { low: heardName(Math.min(...midis), placed), high: heardName(Math.max(...midis), placed) }
      : null,
    timingMs: take.timed && placed.length ? median(placed.map((p) => p.offsetMs)) : null,
    landed: { x: l.filter((x) => x.landed).length, y: l.length },
  }
}

const span = (take: Take, i: number, bars: number) => {
  const last = take.bars[i + bars - 1]!
  return [take.bars[i]!.time, last.time + last.length] as const
}

/**
 * The 2 bars with the most landed changes plus strong-beat chord tones (at least 3 notes); ties go to the
 * tighter timing, then the earlier bars. Null when no 2 bars qualify.
 */
export function bestMoment(take: Take, placed: PlacedNote[]): number | null {
  const l = landings(take, placed)
  let best: { i: number; score: number; spread: number } | null = null
  for (let i = 0; i + 1 < take.bars.length; i++) {
    const [from, to] = span(take, i, 2)
    const inside = placed.filter((p) => p.start >= from && p.start < to)
    if (inside.length < 3) continue
    const score =
      l.filter((x) => x.landed && x.change.time >= from && x.change.time < to).length +
      inside.filter((p) => p.strong && p.role === 'chord').length
    const spread = median(inside.map((p) => Math.abs(p.offsetMs)))
    if (!best || score > best.score || (score === best.score && spread < best.spread))
      best = { i, score, spread }
  }
  return best?.i ?? null
}

/** Where 4 bars go by with no rest of a beat or more: the first bar of each such stretch. */
export function breathless(take: Take, placed: PlacedNote[]): number[] {
  const out: number[] = []
  const sorted = [...placed].sort((a, b) => a.start - b.start)
  for (let i = 0; i + 4 <= take.bars.length; i++) {
    const [from, to] = span(take, i, 4)
    const beat = take.bars[i]!.length / take.feel.beats
    let cursor = from
    let breath = false
    for (const p of sorted) {
      if (p.end <= from || p.start >= to) continue
      if (p.start - cursor >= beat) breath = true
      cursor = Math.max(cursor, p.end)
    }
    if (to - cursor >= beat) breath = true
    if (!breath && !out.some((s) => i < s + 4)) out.push(i)
  }
  return out
}
