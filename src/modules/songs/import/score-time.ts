// Where a file's beats fall in the app's bars, in ticks: meters, pickups, grace notes and swing.
import type { model } from '@coderline/alphatab'
import { barTicks, QUARTER, type SongBar, type SongBeat } from '../../../theory/song'

type Meter = SongBar['time']

/** A beat of the file at its place in the bar, in ticks; without a `beat` it is a rest the app adds. */
export interface Placed {
  beat?: model.Beat
  at: number
  dur: number
  voice: number
  value: SongBeat['value']
}

const WHOLE = 4 * QUARTER
const VALUES = [1, 2, 4, 8, 16, 32, 64] as const
/** A meter of more beats than this is a damaged file, and would hang whatever counts them. */
const MOST_BEATS = 128

const ticksOf = (beat: model.Beat, bar: number) => {
  if (beat.overrideDisplayDuration !== undefined) return beat.overrideDisplayDuration
  if (beat.isFullBarRest) return bar
  const written = beat.duration < 0 ? WHOLE * -beat.duration : WHOLE / beat.duration
  const dots = [1, 1.5, 1.75][beat.dots] ?? 1
  return written * dots * (beat.hasTuplet ? beat.tupletDenominator / beat.tupletNumerator : 1)
}

export const voicesOf = (score: model.Score, bar: number) =>
  score.tracks
    .flatMap((t) => t.staves)
    .flatMap((s) => s.bars[bar]?.voices ?? [])
    .filter((v) => !v.isEmpty)

/** How much music a bar holds, whatever its meter says; a full bar's rest says nothing. */
const filled = (score: model.Score, bar: number) =>
  Math.round(
    Math.max(
      0,
      ...voicesOf(score, bar).map((v) =>
        v.beats.reduce((sum, b) => sum + (b.graceType || b.isFullBarRest ? 0 : ticksOf(b, 0)), 0),
      ),
    ),
  )

/** The meters, and the ticks of rest before a pickup: a short first bar is filled up from its front. */
export function timesOf(score: model.Score) {
  let pickup = 0
  const times = score.masterBars.map((m, i): Meter => {
    const [beats, unit] = [m.timeSignatureNumerator, m.timeSignatureDenominator]
    const known = beats > 0 && beats <= MOST_BEATS && VALUES.some((v) => v === unit)
    const time: Meter = known ? [beats, unit] : [4, 4]
    const short = barTicks({ time }) - filled(score, i)
    if (short <= 0 || short === barTicks({ time })) return time
    if (!i) pickup = short
    // A bar split in two (around a repeat sign): each part is as long as what it holds.
    else if (m.isAnacrusis) {
      const part = barTicks({ time }) - short
      const own = VALUES.find((v) => v >= time[1] && Number.isInteger((part * v) / WHOLE))
      if (own) return [(part * own) / WHOLE, own]
    }
    return time
  })
  return { times, pickup }
}

/** Rests that fill these ticks, longest first. */
function rests(ticks: number, voice: number): Placed[] {
  const out: Placed[] = []
  let at = 0
  for (const value of VALUES)
    for (; ticks - at >= WHOLE / value; at += WHOLE / value)
      out.push({ at, dur: WHOLE / value, voice, value })
  return out
}

/** Swung 8ths or 16ths: the pair's length in ticks and how much later its second note comes. By alphaTab's number. */
const SWING: Record<number, [pair: number, late: number]> = {
  1: [480, 80],
  2: [960, 160],
  3: [480, 120],
  4: [960, 240],
  5: [480, -120],
  6: [960, -240],
}

const BEFORE_THE_BEAT = 2

/** A voice's beats laid out in its bar: grace notes in a short place of their own, swing as it sounds. */
export function placeBeats(
  voice: model.Voice,
  no: number,
  bar: number,
  lead: number,
  feel: number,
): Placed[] {
  const out: Placed[] = []
  let at = voice.beats.every((b) => b.isFullBarRest) ? 0 : lead
  let graces: model.Beat[] = []
  /** Grace notes take their time from the end of the note before, or else from the start of their own. */
  const place = (lender: Placed, before: boolean) => {
    const each = Math.min(graces.length > 1 ? 60 : 120, lender.dur / 2 / graces.length)
    const all = each * graces.length
    const start = before ? lender.at + lender.dur - all : lender.at
    lender.dur -= all
    if (!before) lender.at += all
    const short = graces.map((beat, i): Placed => {
      const value = graces.length > 1 ? 64 : 32
      return { beat, at: start + i * each, dur: each, voice: no, value }
    })
    out.splice(before ? out.length : out.length - 1, 0, ...short)
    graces = []
  }
  for (const beat of voice.beats) {
    if (beat.graceType) {
      graces.push(beat)
      continue
    }
    const value = VALUES.findLast((v) => v <= beat.duration) ?? 1
    const next: Placed = { beat, at, dur: ticksOf(beat, bar), voice: no, value }
    const last = out.at(-1)
    if (graces.length && last && graces[0]!.graceType === BEFORE_THE_BEAT) place(last, true)
    out.push(next)
    if (graces.length) place(next, false)
    at += ticksOf(beat, bar)
  }
  const last = out.at(-1)
  if (graces.length && last) place(last, true)

  const [pair, late] = SWING[feel] ?? [0, 0]
  out.forEach((a, i) => {
    const b = out[i + 1]
    if (!pair || !b || Math.round(a.at) % pair || a.dur !== pair / 2 || b.dur !== pair / 2) return
    a.dur += late
    b.at += late
    b.dur -= late
  })
  return [...(out[0]?.at ? rests(lead, no) : []), ...out]
    .filter((p) => p.at < bar && !p.beat?.isEmpty)
    .map((p) => {
      const start = Math.round(p.at)
      return { ...p, at: start, dur: Math.min(bar, Math.round(p.at + p.dur)) - start }
    })
    .filter((p) => p.dur > 0) // a file's raw durations can be shorter than a tick
}
