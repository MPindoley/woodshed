import { windowSize } from './pitch'
import type { PitchPoint } from './track'

export interface Vibrato {
  /** Cycles a second. */
  rate: number
  /** Peak to peak, in cents. */
  width: number
  /** 0 to 1: how much each cycle is like the one before (1 = all the same). */
  steady: number
}

export interface VibratoTarget {
  title: string
  rate: readonly [number, number]
  width: readonly [number, number]
}

/** The Technique Lab's two targets (CLAUDE.md 2026-12-22, Matt to confirm). */
export const vibratoTarget = {
  wide: { title: 'Wide and slow', rate: [4, 6], width: [50, 100] },
  narrow: { title: 'Narrow and fast', rate: [6, 8], width: [15, 40] },
} as const satisfies Record<string, VibratoTarget>

export const onTarget = (v: Vibrato | null, t: VibratoTarget) =>
  !!v && v.rate >= t.rate[0] && v.rate <= t.rate[1] && v.width >= t.width[0] && v.width <= t.width[1]

/** The track is resampled at 100 Hz. */
const DT = 0.01
/** The pitch detector's window at 48 kHz (43 ms). Each hop's pitch is about the average over it. */
const DETECTOR_WINDOW = windowSize(48000) / 48000
/** The fastest rate looked for, 12.5 Hz, as a lag in samples. The slowest is set by the track's length. */
const MIN_LAG = 8
const MAX_LAG = 50

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b)
  const m = s.length >> 1
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2
}

/** Drops glitches (a hop an octave or a fifth off): points over a semitone from the median around them. */
const deglitch = (track: PitchPoint[]) =>
  track.filter(
    (p, i) => Math.abs(p.pitch - median(track.slice(Math.max(0, i - 2), i + 3).map((q) => q.pitch))) <= 1,
  )

/** The track in cents at even steps, drawn straight across dropped hops. */
function resample(track: PitchPoint[]) {
  const out: number[] = []
  const t0 = track[0]!.t
  let j = 0
  for (let i = 0; t0 + i * DT <= track.at(-1)!.t; i++) {
    const t = t0 + i * DT
    while (j < track.length - 2 && track[j + 1]!.t < t) j++
    const a = track[j]!
    const b = track[j + 1] ?? a
    out.push(100 * (b.t === a.t ? a.pitch : a.pitch + ((b.pitch - a.pitch) * (t - a.t)) / (b.t - a.t)))
  }
  return out
}

/** Centered moving average of `n` (odd) points: `n - 1` shorter, point i centered on x[i + (n >> 1)]. */
function average(x: number[], n: number) {
  const out: number[] = []
  let sum = 0
  x.forEach((v, i) => {
    sum += v - (i >= n ? x[i - n]! : 0)
    if (i >= n - 1) out.push(sum / n)
  })
  return out
}

/** How much an n-point moving average keeps of a sine at `f` Hz. */
const gain = (f: number, n: number) => Math.sin(Math.PI * f * n * DT) / (n * Math.sin(Math.PI * f * DT))
/** How much averaging over `w` seconds keeps of a sine at `f` Hz. */
const sinc = (f: number, w: number) => (w ? Math.sin(Math.PI * f * w) / (Math.PI * f * w) : 1)

/** The track less its straight-line fit, so a slow drift doesn't read as a cycle. */
function detrend(x: number[]) {
  const mt = (x.length - 1) / 2
  const mx = x.reduce((s, v) => s + v, 0) / x.length
  let sxy = 0
  let sxx = 0
  x.forEach((v, i) => {
    sxy += (i - mt) * (v - mx)
    sxx += (i - mt) ** 2
  })
  const b = sxx ? sxy / sxx : 0
  return x.map((v, i) => v - mx - b * (i - mt))
}

/** Normalized autocorrelation at lag k, over the overlap. */
function corr(x: number[], k: number) {
  let xy = 0
  let xx = 0
  let yy = 0
  for (let i = 0; i + k < x.length; i++) {
    xy += x[i]! * x[i + k]!
    xx += x[i]! ** 2
    yy += x[i + k]! ** 2
  }
  return xx && yy ? xy / Math.sqrt(xx * yy) : 0
}

/**
 * The vibrato in a held note's pitch track: its rate from the first strong peak of the track's autocorrelation,
 * its width from the swing in each cycle once the drift is taken off. Null under 3 cycles or with no periodic
 * motion (a straight note, a bend). `window` is the pitch detector's (seconds): averaging over it narrows fast
 * vibrato (7 Hz reads 14% narrow), so the width is scaled back up; pass 0 for an exact track.
 */
export function vibrato(track: PitchPoint[], window = DETECTOR_WINDOW): Vibrato | null {
  const clean = deglitch(track)
  if (clean.length < 2) return null
  const x = resample(clean)
  const s = average(detrend(x), 3)
  const r = Array.from({ length: Math.min(MAX_LAG, s.length >> 1) + 2 }, (_, k) => corr(s, k))
  // A real cycle dips before it peaks, so a slowly falling curve (a bend, a drift) never counts.
  const peaks: number[] = []
  for (let k = MIN_LAG; k < r.length - 1; k++)
    if (r[k]! >= r[k - 1]! && r[k]! > r[k + 1]! && r[k]! >= 0.5 && r[k]! - Math.min(...r.slice(1, k)) >= 0.5)
      peaks.push(k)
  if (!peaks.length) return null
  const top = Math.max(...peaks.map((k) => r[k]!))
  // The first peak near the top, not a multiple of the period.
  const k = peaks.find((k) => r[k]! >= 0.9 * top)!
  const [a, b, c] = [r[k - 1]!, r[k]!, r[k + 1]!]
  const shift = a - 2 * b + c ? (0.5 * (a - c)) / (a - 2 * b + c) : 0
  const period = k + shift
  const rate = 1 / (period * DT)
  if ((x.length - 1) * DT * rate < 3) return null
  // Width: take off the average over one period (the drift), then the biggest swing in each period.
  const n = 2 * Math.round(period / 2) + 1
  const h = n >> 1
  const v = average(
    average(x, n).map((m, i) => x[i + h]! - m),
    3,
  )
  const L = Math.ceil(period)
  const swings: number[] = []
  for (let i = 0; i + L <= v.length; i += L) {
    const w = v.slice(i, i + L)
    swings.push(Math.max(...w) - Math.min(...w))
  }
  if (!swings.length) return null
  return {
    rate,
    width: median(swings) / ((1 - gain(rate, n)) * gain(rate, 3) * sinc(rate, window)),
    steady: Math.max(0, Math.min(1, b - 0.25 * (a - c) * shift)),
  }
}
