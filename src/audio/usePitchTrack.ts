import { useEffect, useEffectEvent, useState } from 'react'
import { pickTracker, type PitchPoint } from './dsp/track'
import { onFrame, useMic } from './mic'

const NONE: PitchPoint[] = []

/**
 * The pitch track of the pick ringing now, live from the mic, for the Technique Lab's meters: feed it to
 * `bendResult` or `vibrato` (the last 2 s or so). `onEnd` gets each pick once it ends (a new pick, or a quarter
 * second with no clear pitch), for grading. Empty while the mic is off. Re-renders at most once per animation frame.
 */
export function usePitchTrack(onEnd?: (track: PitchPoint[]) => void) {
  const mic = useMic((m) => m.status === 'on')
  const [track, setTrack] = useState<PitchPoint[]>([])
  const ended = useEffectEvent((t: PitchPoint[]) => onEnd?.(t))
  useEffect(() => {
    const next = pickTracker()
    let live: PitchPoint[] = []
    let shown = 0
    let raf = 0
    const off = onFrame((f) => {
      const r = next(f)
      if (r.ended) ended(r.ended)
      if (!r.ended && r.track.length === shown) return
      live = r.track
      shown = live.length
      raf ||= requestAnimationFrame(() => {
        raf = 0
        setTrack([...live])
      })
    })
    return () => {
      off()
      cancelAnimationFrame(raf)
    }
  }, [])
  return mic ? track : NONE
}
