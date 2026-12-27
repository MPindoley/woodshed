import { useEffect, useRef, useState } from 'react'
import { startMetronome, type RunningMetronome } from '../../audio/clock'
import type { Click, MetronomeConfig } from '../../audio/metronome'
import { onOnset } from '../../audio/mic'
import { audio } from '../../audio/pluck'
import { offsetsMs } from '../../audio/timing'
import { useSettings } from '../../ui/settings'

/**
 * Run `cfg` while it is set (memoize it: a new object restarts the clicks). A new tempo alone takes over at the next
 * beat, except in a drill that counts bars (`onBar`): there it starts again at bar 0, so a rep has one tempo. `click`
 * is the click being heard now, with the speaker's output latency taken off, and changes once per click; `onBar` hears
 * each new bar; `onStep` hears each grid click as it is scheduled (ahead of time, on the audio clock).
 */
export function useMetronome(
  cfg: MetronomeConfig | null,
  volume: number,
  onBar?: (bar: number) => void,
  onStep?: (c: Click) => void,
) {
  const vol = useRef(volume)
  const bar = useRef(onBar)
  const step = useRef(onStep)
  const latest = useRef(cfg)
  useEffect(() => {
    bar.current = onBar
    step.current = onStep
    latest.current = cfg
  })
  const run = useRef<RunningMetronome | null>(null)
  const [click, setClick] = useState<Click | null>(null)
  useEffect(() => {
    vol.current = volume
  }, [volume])
  const started = cfg && !onBar ? JSON.stringify({ ...cfg, bpm: 0 }) : cfg
  useEffect(() => {
    const cfg = latest.current
    if (!cfg) return
    const { ctx } = audio()
    const m = startMetronome(
      cfg,
      () => vol.current,
      (c) => step.current?.(c),
    )
    run.current = m
    let raf = 0
    let shown: Click | undefined
    const tick = () => {
      const now = ctx.currentTime - (ctx.outputLatency || 0)
      const c = m.clicks.findLast((x) => x.time <= now)
      if (c && c !== shown) {
        if (c.bar !== shown?.bar) bar.current?.(c.bar)
        setClick((shown = c))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      m.stop()
      cancelAnimationFrame(raf)
      run.current = null
      setClick(null)
    }
  }, [started])
  useEffect(() => {
    if (cfg) run.current?.retune(cfg)
  }, [cfg])
  return { run, click }
}

/**
 * Signed ms from each pick attack to the nearest click (silent clicks included), while `on`. Uses the
 * calibrated latency, or the browser's output latency as a rough guess.
 * shortcut: through speakers the mic also hears the click itself and scores it as a hit; the page asks for
 * headphones or an interface until onsets are gated on the click's own echo.
 */
export function useOffsets(
  run: { current: RunningMetronome | null },
  on: boolean,
  onHit?: (ms: number) => void,
) {
  const latencyMs = useSettings((s) => s.latencyMs)
  const hit = useRef(onHit)
  useEffect(() => {
    hit.current = onHit
  })
  const [offsets, setOffsets] = useState<number[]>([])
  useEffect(() => {
    if (!on) return
    const { ctx } = audio()
    const latency = latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
    return onOnset((t) => {
      const m = run.current
      if (!m) return
      const [ms] = offsetsMs(
        [t],
        m.clicks.map((c) => c.time),
        latency,
      )
      if (ms === undefined) return
      hit.current?.(ms)
      setOffsets((o) => [...o.slice(-63), ms])
    })
  }, [on, latencyMs, run])
  return { offsets, clear: () => setOffsets([]), calibrated: latencyMs !== null }
}
