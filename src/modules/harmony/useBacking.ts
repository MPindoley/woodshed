import { useEffect, useRef, useState } from 'react'
import { startBacking, type BackingConfig } from '../../audio/player'
import { audio } from '../../audio/pluck'

/** Where the band is now: the bar played (-1 = count-in), its chart bar, which chord of a split bar, and the beat. */
export interface Heard {
  index: number
  bar: number
  chord: number
  beat: number
}

/**
 * Loop the backing while `playing`; `cfg` changes land on the next bar, and a new `song` starts over from its count-in.
 * Re-renders once per beat heard.
 */
export function useBacking(playing: boolean, cfg: BackingConfig, song?: unknown): Heard | null {
  const ref = useRef(cfg)
  const [heard, setHeard] = useState<Heard | null>(null)
  useEffect(() => {
    // While the chart text doesn't parse, keep looping the last chart that did.
    ref.current = cfg.bars.length ? cfg : { ...cfg, bars: ref.current.bars }
  })
  useEffect(() => {
    if (!playing) return
    const { ctx } = audio()
    const run = startBacking(() => ref.current)
    let raf = 0
    let shown = ''
    const tick = () => {
      const now = ctx.currentTime - (ctx.outputLatency || 0)
      const b = run.bars.findLast((x) => x.time <= now)
      const bars = ref.current.bars
      if (b && bars.length) {
        const bar = b.index < 0 ? -1 : b.index % bars.length
        const split = bar < 0 ? 1 : bars[bar]!.length
        const at = (now - b.time) / b.length
        const chord = Math.min(split - 1, Math.floor(at * split))
        const beat = Math.min(ref.current.style.beats - 1, Math.floor(at * ref.current.style.beats))
        const id = `${b.index}:${chord}:${beat}`
        if (id !== shown) {
          shown = id
          setHeard({ index: b.index, bar, chord, beat })
        }
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      run.stop()
      cancelAnimationFrame(raf)
      setHeard(null)
    }
  }, [playing, song])
  return heard
}
