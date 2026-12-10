/** An answer note expected at an audio-clock time. */
export interface ExpectedNote {
  midi: number
  at: number
}

export interface ScoredNote {
  midi: number
  /** Right pitch class (any octave); null when nothing was heard near it. */
  pitch: boolean | null
  /** Heard minus expected, after latency; null when nothing was heard. */
  ms: number | null
}

/**
 * Score a sung or played answer: each expected note takes the nearest unused heard note within `reach` seconds,
 * after taking off the device `latency`. Timing counts as on time within `band` seconds, whatever the pitch.
 */
export function scoreAnswer(
  expected: ExpectedNote[],
  heard: { midi: number; t: number }[],
  { reach = 0.25, latency = 0, band = 0.03 } = {},
) {
  const used = new Set<number>()
  const notes: ScoredNote[] = expected.map((e) => {
    let best = -1
    heard.forEach((h, i) => {
      const d = Math.abs(h.t - latency - e.at)
      if (!used.has(i) && d <= reach && (best < 0 || d < Math.abs(heard[best]!.t - latency - e.at))) best = i
    })
    if (best < 0) return { midi: e.midi, pitch: null, ms: null }
    used.add(best)
    const h = heard[best]!
    return {
      midi: e.midi,
      pitch: (((h.midi - e.midi) % 12) + 12) % 12 === 0,
      ms: Math.round((h.t - latency - e.at) * 1000),
    }
  })
  const timed = notes.filter((n) => n.ms !== null).map((n) => n.ms!)
  return {
    notes,
    pitch: notes.filter((n) => n.pitch).length,
    onTime: timed.filter((ms) => Math.abs(ms) <= band * 1000).length,
    meanMs: timed.length ? timed.reduce((a, b) => a + b, 0) / timed.length : null,
  }
}

export type Score = ReturnType<typeof scoreAnswer>

/** "3 of 4 notes · 2 on time · average 18 ms late". */
export function describeScore(s: Score): string {
  if (s.meanMs === null) return 'Nothing heard'
  const ms = Math.round(Math.abs(s.meanMs))
  return `${s.pitch} of ${s.notes.length} notes · ${s.onTime} on time · average ${ms} ms ${s.meanMs < 0 ? 'early' : 'late'}`
}
