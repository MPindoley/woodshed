export interface MetronomeConfig {
  bpm: number
  /** Beats per bar. */
  beats: number
  /** Clicks per beat: 1 quarters, 2 eighths, 3 triplets, 4 sixteenths. */
  subdivision: 1 | 2 | 3 | 4
  /** Accent beat 1 (with `groups`, the first beat of each group). */
  accent: boolean
  /** Beats grouped for the accents, e.g. 6/8 as [3, 3], 7/8 as [2, 2, 3]; they add up to `beats`. */
  groups?: readonly number[]
  /** Swing, 50 (straight) to 75: where the off-beat 8th (or 16th) falls, as a percent of its pair. */
  swing?: number
  /** Click only on beats 2 and 4 (every second beat); with `groups`, on each group's first beat but the bar's. */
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
  // Nothing to climb when the tempo is already at (or past) the target.
  if (!ramp || (ramp.to - bpm) * ramp.step <= 0) return bpm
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

/** Where a click falls in its beat (0–1). Swing delays every second 8th (2 per beat) or 16th (4 per beat). */
function subPos({ subdivision, swing = 50 }: MetronomeConfig, sub: number): number {
  if (subdivision !== 2 && subdivision !== 4) return sub / subdivision
  const pair = 2 / subdivision
  return Math.floor(sub / 2) * pair + (sub % 2 ? (swing / 100) * pair : 0)
}

/** The beats that start a group (just beat 1 without groups). */
export function groupStarts(cfg: Pick<MetronomeConfig, 'groups'>): number[] {
  const out = [0]
  for (const g of cfg.groups?.slice(0, -1) ?? []) out.push(out.at(-1)! + g)
  return out
}

/** The beats a backbeat click sounds on: 2 and 4, or 8th 4 in 6/8. */
export const onBackbeat = (cfg: Pick<MetronomeConfig, 'groups'>, beat: number) =>
  cfg.groups ? beat > 0 && groupStarts(cfg).includes(beat) : beat % 2 === 1

/** Every click (sounded or silent) in bars [from, to). */
export function clickTimes(cfg: MetronomeConfig, from: number, to: number): Click[] {
  const out: Click[] = []
  const starts = groupStarts(cfg)
  for (let bar = from; bar < to; bar++) {
    const start = barStart(cfg, bar)
    const beatLength = 60 / bpmAt(cfg, bar)
    const gapped = !!cfg.gap && bar % (cfg.gap.on + cfg.gap.off) >= cfg.gap.on
    for (let beat = 0; beat < cfg.beats; beat++) {
      for (let sub = 0; sub < cfg.subdivision; sub++) {
        out.push({
          time: start + (beat + subPos(cfg, sub)) * beatLength,
          bar,
          beat,
          sub,
          accent: cfg.accent && !cfg.backbeat && sub === 0 && starts.includes(beat),
          silent:
            gapped || (!!cfg.silentSubs && sub > 0) || (cfg.backbeat && (sub > 0 || !onBackbeat(cfg, beat))),
        })
      }
    }
  }
  return out
}

/** Seconds from the start to grid step `step`, counting every click (sounded or silent) from bar 0. */
export function gridTime(cfg: MetronomeConfig, step: number): number {
  const perBar = cfg.beats * cfg.subdivision
  const bar = Math.floor(step / perBar)
  const i = step - bar * perBar
  const beat = Math.floor(i / cfg.subdivision)
  return barStart(cfg, bar) + (beat + subPos(cfg, i % cfg.subdivision)) * (60 / bpmAt(cfg, bar))
}

/** A click this close to a window's edge (1 µs, in seconds) counts as on it. */
const EDGE = 1e-6

/**
 * The clicks of a running metronome that started at `t0` (audio-clock seconds), read window by window. `retune` swaps
 * the config for one with the same meter: it takes over at the next beat not read yet, and the bar goes on.
 */
export function clickTrack(cfg: MetronomeConfig, t0: number) {
  // Each config with the bar-0 time that puts its beats where they belong, and the time it takes over.
  let parts = [{ cfg, t0, from: t0 }]
  let read = t0
  // Windows only move on, so search from the last bar found.
  let hint = 0
  const barOf = (p: (typeof parts)[number], t: number) => {
    while (barStart(p.cfg, hint + 1) <= t - p.t0) hint++
    return hint
  }
  return {
    between(from: number, to: number): Click[] {
      parts = parts.filter((_, i) => i === parts.length - 1 || parts[i + 1]!.from > from)
      read = Math.max(read, to)
      return parts.flatMap((p, i) => {
        const start = Math.max(from, p.from) - EDGE
        const end = Math.min(to, parts[i + 1]?.from ?? Infinity) - EDGE
        if (end <= start) return []
        return clickTimes(p.cfg, barOf(p, start), barOf(p, end) + 1)
          .map((c) => ({ ...c, time: c.time + p.t0 }))
          .filter((c) => c.time >= start && c.time < end)
      })
    },
    retune(next: MetronomeConfig) {
      // A change still waiting for its beat gives way to this one.
      parts = parts.filter((p, i) => i === 0 || p.from < read)
      const now = parts.at(-1)!
      const at = read - now.t0
      let bar = barOf(now, read)
      let beat = Math.ceil(((at - barStart(now.cfg, bar)) * bpmAt(now.cfg, bar)) / 60 - EDGE)
      if (beat === now.cfg.beats) [bar, beat] = [bar + 1, 0]
      const time = (c: MetronomeConfig) => barStart(c, bar) + (beat * 60) / bpmAt(c, bar)
      const from = now.t0 + time(now.cfg)
      parts.push({ cfg: next, t0: from - time(next), from })
    },
  }
}
