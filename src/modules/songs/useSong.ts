import { useCallback, useEffect, useRef, useState } from 'react'
import type { ScheduledBar } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { spotTicks, startSong, type SongPlay, type SongSpot } from '../../audio/song-player'

export type { SongPlay, SongSpot }

export interface SongPlayer {
  spot: SongSpot | null
  playing: boolean
  /** From a place in `order` (0 without it). */
  play: (from?: number) => void
  stop: () => void
  /** The bars scheduled so far, on the audio clock: `index` is the place in `order`, going on past the end. */
  bars: () => readonly ScheduledBar[]
}

/**
 * Plays a song while `playing`; `spot` follows what is heard, once per 16th and note. A change of speed, tracks, mutes,
 * click or loop lands on the next bar; other bars, notes or `order` start it over from its count-in. It stops at the
 * end, when its page goes, and when the screen is hidden.
 */
export function useSong(play: SongPlay): SongPlayer {
  const latest = useRef(play)
  const bars = useRef<readonly ScheduledBar[]>([])
  /** What was started, and from where. */
  const [run, setRun] = useState<{ from: number; what: unknown[] } | null>(null)
  const [spot, setSpot] = useState<SongSpot | null>(null)
  const { bars: written, tracks } = play.song
  const order = play.order.join()
  useEffect(() => {
    latest.current = play
  })
  useEffect(() => {
    if (!run || !order) return
    const { ctx } = audio()
    const same = [written, tracks, order].every((x, i) => x === run.what[i])
    const song = startSong(() => latest.current, same ? run.from : 0)
    bars.current = song.bars
    let raf = 0
    let shown: SongSpot | null = null
    let ticks: { of: string; at: number[] } = { of: '', at: [] }
    const follow = () => {
      const now = song.spot(ctx.currentTime - (ctx.outputLatency || 0))
      if (now === 'over') return setRun(null)
      if (now) {
        const { order: steps, tracks: on } = latest.current
        const bar = now.bar < 0 ? (steps[same ? run.from : 0] ?? 0) : now.bar
        const of = `${bar}:${on.join()}`
        if (of !== ticks.of) ticks = { of, at: spotTicks(latest.current, bar) }
        const tick = ticks.at.findLast((t) => t <= now.tick + 1) ?? 0
        if (tick !== shown?.tick || now.step !== shown.step) setSpot((shown = { ...now, tick }))
      }
      raf = requestAnimationFrame(follow)
    }
    raf = requestAnimationFrame(follow)
    const hide = () => document.hidden && setRun(null)
    document.addEventListener('visibilitychange', hide)
    return () => {
      song.stop()
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', hide)
      setSpot(null)
    }
  }, [run, written, tracks, order])

  const start = useCallback((from = 0) => {
    const { song, order: steps } = latest.current
    setRun(steps.length ? { from, what: [song.bars, song.tracks, steps.join()] } : null)
  }, [])
  const stop = useCallback(() => setRun(null), [])
  const scheduled = useCallback(() => bars.current, [])
  return { spot, playing: run !== null, play: start, stop, bars: scheduled }
}
