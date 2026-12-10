export interface MetronomeConfig {
  bpm: number
  /** Beats per bar. */
  beats: number
  /** Clicks per beat: 1 quarters, 2 eighths, 3 triplets, 4 sixteenths. */
  subdivision: 1 | 2 | 3 | 4
  /** Accent beat 1. */
  accent: boolean
  /** Click only on beats 2 and 4 (every second beat). */
  backbeat: boolean
  /** Subdivisions stay in the timing grid but are not sounded. */
  silentSubs?: boolean
  /** Play `on` bars, then drop out for `off` bars. */
  gap?: { on: number; off: number }
  /** Change the tempo by `step` bpm every `every` bars until it reaches `to`. */
  ramp?: { step: number; every: number; to: number }
}

export interface Click {
  /** Seconds from the start. */
  time: number
  bar: number
  beat: number
  sub: number
  accent: boolean
  /** Part of the timing grid but not sounded (gap bars, off-beats in backbeat mode). */
  silent: boolean
}

export function bpmAt({ bpm, ramp }: MetronomeConfig, bar: number): number {
  if (!ramp || ramp.step === 0) return bpm
  const raw = bpm + ramp.step * Math.floor(bar / ramp.every)
  return ramp.step > 0 ? Math.min(raw, ramp.to) : Math.max(raw, ramp.to)
}

/** When a bar starts, in seconds. Without a ramp it is one multiplication, so long runs never drift. */
export function barStart(cfg: MetronomeConfig, bar: number): number {
  if (!cfg.ramp || cfg.ramp.step === 0) return (bar * cfg.beats * 60) / cfg.bpm
  let t = 0
  for (let b = 0; b < bar; b++) t += (cfg.beats * 60) / bpmAt(cfg, b)
  return t
}

/** Every click (sounded or silent) in bars [from, to). */
export function clickTimes(cfg: MetronomeConfig, from: number, to: number): Click[] {
  const out: Click[] = []
  for (let bar = from; bar < to; bar++) {
    const start = barStart(cfg, bar)
    const beatLength = 60 / bpmAt(cfg, bar)
    const gapped = !!cfg.gap && bar % (cfg.gap.on + cfg.gap.off) >= cfg.gap.on
    for (let beat = 0; beat < cfg.beats; beat++) {
      for (let sub = 0; sub < cfg.subdivision; sub++) {
        out.push({
          time: start + (beat + sub / cfg.subdivision) * beatLength,
          bar,
          beat,
          sub,
          accent: cfg.accent && !cfg.backbeat && beat === 0 && sub === 0,
          silent: gapped || (!!cfg.silentSubs && sub > 0) || (cfg.backbeat && sub === 0 && beat % 2 === 0),
        })
      }
    }
  }
  return out
}
