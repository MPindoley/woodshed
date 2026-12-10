import { useEffect, useRef, useState } from 'react'
import { startBacking, type BackingConfig } from '../../audio/player'
import { audio } from '../../audio/pluck'

/** Where the band is now: the bar played (-1 = count-in), its chart bar, and which chord of a split bar. */
export interface Heard {
  index: number
  bar: number
  chord: number
}

/** Loop the backing while `playing`; `cfg` changes land on the next bar. Re-renders once per chord heard. */
export function useBacking(playing: boolean, cfg: BackingConfig): Heard | null {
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
        const chord = Math.min(split - 1, Math.floor(((now - b.time) / b.length) * split))
        const id = `${b.index}:${chord}`
        if (id !== shown) {
          shown = id
          setHeard({ index: b.index, bar, chord })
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
  }, [playing])
  return heard
}
