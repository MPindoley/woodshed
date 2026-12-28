// What the mic heard of a written line played over the click: a scale run, a rhythm, a reading line, a study.
import { ON_TIME_MS } from '../audio/timing'
import type { LickNote } from '../theory/licks'

/** The line's first beat on the audio clock, and seconds a grid step. */
export interface LineRun {
  t0: number
  sec: number
}

export interface LineHeard {
  /** Per written onset: heard in its place. */
  right: boolean[]
  /** Signed ms of each one heard, against its beat. */
  offsets: number[]
  /** Attacks that belong to no written onset. */
  strays: number
}

/** How far from its beat a note still counts as that note, in seconds: half the way to its neighbours, at most. */
const REACH = 0.25

interface Onset {
  time: number
  reach: number
  midis: number[]
}

function onsets(line: readonly LickNote[], { t0, sec }: LineRun): Onset[] {
  const ats = [...new Set(line.map((n) => n.at))].sort((a, b) => a - b)
  return ats.map((at, i) => {
    const gap = Math.min(at - (ats[i - 1] ?? -Infinity), (ats[i + 1] ?? Infinity) - at)
    return {
      time: t0 + at * sec,
      reach: Math.min(REACH, (gap * sec) / 2),
      midis: line.filter((n) => n.at === at).map((n) => n.midi),
    }
  })
}

/** Match each onset to the nearest unused attack within its reach that `fits` it. */
function match<T>(
  written: Onset[],
  heard: readonly T[],
  time: (x: T) => number,
  fits: (o: Onset, x: T) => boolean,
) {
  const used = new Set<T>()
  const offsets: number[] = []
  const right = written.map((o) => {
    const off = (x: T) => time(x) - o.time
    const near = heard
      .filter((x) => !used.has(x) && Math.abs(off(x)) <= o.reach + 1e-9 && fits(o, x))
      .sort((a, b) => Math.abs(off(a)) - Math.abs(off(b)))[0]
    if (near === undefined) return false
    used.add(near)
    offsets.push(off(near) * 1000)
    return true
  })
  return { right, offsets, strays: heard.length - used.size }
}

/** The line's notes against the notes heard (their starts moved back by the latency). */
export const judgeNotes = (
  line: readonly LickNote[],
  run: LineRun,
  heard: readonly { midi: number; start: number }[],
): LineHeard =>
  match(
    onsets(line, run),
    heard,
    (x) => x.start,
    (o, x) => o.midis.includes(x.midi),
  )

/** The line's rhythm against the pick attacks heard. */
export const judgeHits = (line: readonly LickNote[], run: LineRun, attacks: readonly number[]): LineHeard =>
  match(
    onsets(line, run),
    attacks,
    (t) => t,
    () => true,
  )

/** The shares a line must reach; without `time` it is judged on its notes alone. `rests`: they must be kept clear too. */
export interface LineMark {
  notes: number
  time?: number
  rests?: boolean
}

export interface LineResult {
  pass: boolean
  right: number
  of: number
  onTime: number
  /** What kept it from passing: the one thing to work on. */
  work?: 'notes' | 'time' | 'rests' | 'calibrate'
}

/** Attacks in the rests that a line with a `rests` mark may still have, as a share of its hits. */
const STRAYS = 0.1

/** Whether the mic can pass the line. Timing needs calibration: without it, a line with a `time` mark is the player's to grade. */
export function lineResult(heard: LineHeard, mark: LineMark, calibrated: boolean): LineResult {
  const of = heard.right.length
  const right = heard.right.filter(Boolean).length
  const onTime = heard.offsets.filter((ms) => Math.abs(ms) <= ON_TIME_MS).length
  const work =
    right === 0 || right < mark.notes * of
      ? ('notes' as const)
      : mark.time === undefined
        ? undefined
        : !calibrated
          ? ('calibrate' as const)
          : onTime < mark.time * of
            ? ('time' as const)
            : mark.rests && heard.strays > STRAYS * of
              ? ('rests' as const)
              : undefined
  return { pass: work === undefined, right, of, onTime, ...(work && { work }) }
}
