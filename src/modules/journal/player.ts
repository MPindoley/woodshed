import { useEffect, useRef, useState } from 'react'
import { audio } from '../../audio/pluck'
import { playRecording, playTake, type Recording } from '../../audio/recorder'
import { db } from '../../data/db'
import { listenPlan } from './journal'

export const KEEP_RULE =
  'Star a take to keep it. Unstarred takes are kept 14 days, except each drill’s first and latest take, which stay as its before and after.'

export interface Player {
  playing: number | null
  toggle: (id: number) => void
}

/**
 * One saved take playing at a time: with its band re-played under it when the take holds one, else the audio
 * alone. Playing the same take again stops it.
 */
export function usePlayer(): Player {
  const [playing, setPlaying] = useState<number | null>(null)
  const stop = useRef(() => {})
  const asked = useRef(0)
  // Unmounting also drops a take still loading, so nothing starts that nothing can stop.
  useEffect(
    () => () => {
      asked.current++
      stop.current()
    },
    [],
  )
  const toggle = async (id: number) => {
    const again = playing === id
    stop.current()
    stop.current = () => {}
    const ask = ++asked.current
    if (again) return
    const data = await db.takeAudio.get(id).catch(() => undefined)
    if (!data || ask !== asked.current) return
    const plan = listenPlan(data.take)
    const rec: Recording = { notes: [], frames: [], audio: data.audio, latency: plan.latency }
    const done = () => setPlaying((p) => (p === id ? null : p))
    if (plan.band && plan.from) {
      const run = playTake(rec, plan.band, plan.from, done)
      stop.current = () => {
        run.stop()
        done()
      }
    } else {
      const source = playRecording(rec, rec.audio.t0 - rec.latency, audio().ctx.currentTime + 0.05)
      source.onended = done
      stop.current = () => {
        source.onended = null
        source.stop()
        done()
      }
    }
    setPlaying(id)
  }
  return {
    playing,
    toggle: (id) =>
      void toggle(id).catch((e: unknown) => {
        console.warn('Could not play the take', e)
        setPlaying(null)
      }),
  }
}
