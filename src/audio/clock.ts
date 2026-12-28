import { audio } from './pluck'
import { clickTrack, type Click, type MetronomeConfig } from './metronome'

/**
 * Lookahead scheduler: a short wake-up keeps `schedule(from, to)` filled about 200 ms ahead on the
 * AudioContext clock, so every sound gets an exact audio-clock time and timer jitter never reaches the ear.
 * shortcut: background tabs throttle the wake-up; move it to a Worker if clicks gap with the tab hidden.
 */
export function startClock(schedule: (from: number, to: number) => void, lookahead = 0.2): () => void {
  const { ctx } = audio()
  let until = ctx.currentTime
  const run = () => {
    const ahead = ctx.currentTime + lookahead
    if (ahead <= until) return
    schedule(until, ahead)
    until = ahead
  }
  run()
  const id = setInterval(run, 25)
  return () => clearInterval(id)
}

/** A short synthesized click: high on the accent, low on subdivisions. `to`: a bus of its own, to be cut with it. */
export function click(when: number, kind: 'accent' | 'beat' | 'sub', gain = 0.5, to?: AudioNode) {
  const { ctx, out } = audio()
  const osc = ctx.createOscillator()
  const env = ctx.createGain()
  osc.frequency.value = kind === 'accent' ? 1760 : kind === 'beat' ? 1175 : 880
  const peak = kind === 'sub' ? gain * 0.45 : gain
  env.gain.setValueAtTime(0, when)
  env.gain.linearRampToValueAtTime(peak, when + 0.001)
  env.gain.exponentialRampToValueAtTime(0.001, when + 0.035)
  osc.connect(env).connect(to ?? out)
  osc.start(when)
  osc.stop(when + 0.04)
}

export interface RunningMetronome {
  /** Audio-clock time of bar 0, beat 1, as started. */
  t0: number
  /** Recent and scheduled clicks (sounded or silent), oldest first, with audio-clock times. */
  clicks: Click[]
  /** Swap the config (same meter) while it runs: it takes over at the next beat, and the bar goes on. */
  retune: (cfg: MetronomeConfig) => void
  stop: () => void
}

/**
 * Start clicking `cfg` a moment from now; `volume` is read per click, so it can change while running. `onStep` hears
 * every grid click (silent ones too) as it is scheduled, to schedule its own sounds on the same grid.
 */
export function startMetronome(
  cfg: MetronomeConfig,
  volume: () => number,
  onStep?: (c: Click) => void,
): RunningMetronome {
  const t0 = audio().ctx.currentTime + 0.1
  const track = clickTrack(cfg, t0)
  const clicks: Click[] = []
  const stop = startClock((from, to) => {
    for (const c of track.between(from, to)) {
      clicks.push(c)
      if (!c.silent) click(c.time, c.accent ? 'accent' : c.sub ? 'sub' : 'beat', volume())
      onStep?.(c)
    }
    if (clicks.length > 512) clicks.splice(0, 256)
  })
  return { t0, clicks, retune: track.retune, stop }
}
