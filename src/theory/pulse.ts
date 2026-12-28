// From notes as they were hummed or played, with no click: the beat they were felt in, and where they sit on it.

/** A note as heard: seconds, and a pitch that may lie between two semitones when it was sung. */
export interface HeardTone {
  midi: number
  start: number
  end: number
}

export interface Pulse {
  bpm: number
  /** Seconds of bar 1's downbeat; a pickup starts before it. */
  first: number
  /** 0–1: how well the notes sit on the beat. Under about 0.5 it is a guess. */
  sure: number
}

/** A note on the grid: `at` and `dur` in steps of a 16th from bar 1's downbeat (a pickup is negative). */
export interface GridTone {
  midi: number
  at: number
  dur: number
}

const SLOWEST = 60
const FASTEST = 140
/** Tempos people hum in, gently preferred, so half and double time don't win by a hair. */
const USUAL = 92

/** The pull of a beat on a note `x` beats from it: 1 on it, -1 halfway to the next. */
const near = (x: number) => Math.cos(2 * Math.PI * x)

/** How long each note is until the next one starts: what makes a note feel like a beat. */
const spans = (tones: readonly HeardTone[]) =>
  tones.map((n, i) => (tones[i + 1] ? tones[i + 1]!.start : n.end) - n.start)

/**
 * The tempo and the downbeat of a melody in bars of `beats`: the pulse most notes start on, long ones above all, with
 * the longest notes near the start of a bar. Null under 3 notes.
 */
export function findPulse(tones: readonly HeardTone[], beats = 4): Pulse | null {
  if (tones.length < 3) return null
  const weights = spans(tones).map((s) => Math.sqrt(Math.min(Math.max(s, 0.05), 2)))
  const total = weights.reduce((a, b) => a + b)
  const t0 = tones[0]!.start
  let best = { score: -Infinity, fit: 0, bpm: USUAL, phase: 0 }
  for (let bpm = SLOWEST; bpm <= FASTEST; bpm += 0.5) {
    const beat = 60 / bpm
    // 24 places for the beat, a triplet 32nd apart.
    for (let k = 0; k < 24; k++) {
      const phase = k / 24
      let fit = 0
      tones.forEach((n, i) => {
        const x = (n.start - t0) / beat - phase
        fit += weights[i]! * (0.6 * near(x) + 0.4 * near(2 * x))
      })
      fit /= total
      const score = fit - 0.25 * Math.log2(bpm / USUAL) ** 2
      if (score > best.score) best = { score, fit, bpm, phase }
    }
  }
  const beat = 60 / best.bpm
  // The bar line: the beat, up to a bar before the first full beat, that puts the most length on 1 and 3.
  const at = (n: HeardTone) => (n.start - t0) / beat - best.phase
  let bar = 0
  let most = -Infinity
  for (let b = 0; b < beats; b++) {
    const lead = Math.round(at(tones[0]!)) - b
    let sum = b ? -0.15 * total : 0
    tones.forEach((n, i) => {
      const x = at(n) - lead
      if (Math.abs(x - Math.round(x)) > 0.2) return
      const place = ((Math.round(x) % beats) + beats) % beats
      sum += weights[i]! * (place === 0 ? 1 : place === beats / 2 ? 0.4 : 0)
    })
    // `b` beats of pickup is as good as starting the bar `b` beats in; the later bar line keeps the pickup short.
    if (sum > most) [most, bar] = [sum, lead]
  }
  const first = t0 + (best.phase + bar) * beat
  // A first note over half a bar into the bar is a pickup to the next one.
  const late = (t0 - first) / beat
  return {
    bpm: Math.round(best.bpm),
    first: late > beats / 2 ? first + beats * beat : first,
    sure: Math.max(0, Math.min(1, best.fit)),
  }
}

/**
 * The notes on a 16th grid at a pulse: each starts on its nearest step and lasts until it was let go, or until the
 * next one when the gap between them is only a breath. Two notes on one step keep the longer.
 */
export function onGrid(
  tones: readonly HeardTone[],
  { bpm, first }: Pick<Pulse, 'bpm' | 'first'>,
): GridTone[] {
  const step = 60 / bpm / 4
  const out: (GridTone & { long: number })[] = []
  for (const n of tones) {
    // `+ 0` turns -0 into 0.
    const at = Math.round((n.start - first) / step) + 0
    const long = n.end - n.start
    const last = out.at(-1)
    if (last && at <= last.at) {
      if (long > last.long) out[out.length - 1] = { ...last, midi: Math.round(n.midi), long }
      continue
    }
    out.push({ midi: Math.round(n.midi), at, dur: Math.max(1, Math.round(long / step)), long })
  }
  return out.map(({ midi, at, dur }, i) => {
    const room = out[i + 1] ? out[i + 1]!.at - at : Infinity
    return { midi, at, dur: room - dur <= 1 ? room : Math.min(dur, room) }
  })
}
