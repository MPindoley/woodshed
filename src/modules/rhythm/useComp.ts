import { useMemo, useRef, useState } from 'react'
import { gridTime, type Click, type MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { pluck, scratch } from '../../audio/pluck'
import { summarize } from '../../audio/timing'
import { saveAttempt } from '../../data/db'
import { REP_BARS, grooveRep } from '../../practice/adaptive'
import { compSteps, shapeNotes, type CompPattern } from '../../practice/comping'
import { useSettings } from '../../ui/settings'
import { useRhythm } from './store'
import { useMetronome, useOffsets } from './useMetronome'

export type CompMode = 'idle' | 'demo' | 'reps'

export interface Rep {
  n: number
  bpm: number
  line: string
  clean: boolean
}

/** Grid step `c` counted from the run's start (16ths). */
const stepOf = (c: Pick<Click, 'bar' | 'beat' | 'sub'>) => c.bar * 16 + c.beat * 4 + c.sub

/**
 * A comping pattern on the click: `demo` plays it with the pluck on the click's grid; `reps` runs 8-bar reps the mic
 * scores like the groove block (clean = 80% of hits within ±30 ms after calibration, saved as a pass; otherwise
 * unsure, never a miss). `step` is the pattern step heard now.
 */
export function useComp(p: CompPattern, bpm: number, backbeat: boolean, onHit: (ms: number) => void) {
  const volume = useRhythm((r) => r.volume)
  const micOn = useMic((m) => m.status === 'on')
  const calibrated = useSettings((s) => s.latencyMs !== null)
  const [mode, setMode] = useState<CompMode>('idle')
  const [reps, setReps] = useState<Rep[]>([])
  const hits = useRef<number[]>([])
  const steps = useMemo(() => compSteps(p), [p])
  // A new object per mode: switching between the demo and reps restarts the clock at bar 0.
  const cfg = useMemo<MetronomeConfig | null>(
    () =>
      mode === 'idle'
        ? null
        : { bpm, beats: 4, subdivision: 4, silentSubs: true, accent: !backbeat, backbeat, swing: p.swing },
    [mode, bpm, backbeat, p.swing],
  )

  const endRep = () => {
    const offsets = hits.current
    hits.current = []
    const r = grooveRep(offsets, calibrated)
    if (!r) return
    saveAttempt({
      exercise: `rhythm-comp-${p.id}`,
      item: `${REP_BARS} bars`,
      source: 'mic',
      bpm,
      ...r,
    }).catch((e: unknown) => console.warn('Could not save the attempt', e))
    const clean = r.result === 'pass'
    const line = `${summarize(offsets).onTime} of ${offsets.length} on time${clean ? ', clean' : ''}`
    setReps((rs) => [{ n: (rs[0]?.n ?? 0) + 1, bpm, line, clean }, ...rs].slice(0, 4))
  }

  const play = (c: Click) => {
    if (mode !== 'demo' || !cfg) return
    const g = stepOf(c)
    const s = steps[g % steps.length]!
    if (s.stroke === 'rest' || !s.shape) return
    if (s.stroke === 'mute') return scratch(c.time, volume * 0.5)
    // A down-stroke strums from the low string up, an up-stroke from the high string down.
    const notes = shapeNotes(p.shapes[s.shape]!).sort((a, b) => b.string - a.string)
    if (c.sub % 2) notes.reverse()
    const ring = gridTime(cfg, g + s.ring) - gridTime(cfg, g) - 0.02
    notes.forEach((n, i) => pluck(n.midi, c.time + i * 0.008, ring))
  }

  const { run, click } = useMetronome(
    cfg,
    volume,
    (bar) => {
      if (mode !== 'reps') return
      // A new run starts at bar 0: hits from before it belong to no rep.
      if (bar === 0) hits.current = []
      else if (bar % REP_BARS === 0) endRep()
    },
    play,
  )
  const { offsets, clear } = useOffsets(run, mode === 'reps' && micOn, (ms) => {
    hits.current.push(ms)
    onHit(ms)
  })
  const step = click ? stepOf(click) % steps.length : null
  const bar = click && mode === 'reps' ? (click.bar % REP_BARS) + 1 : null
  return { mode, setMode, steps, step, bar, reps, offsets, clear, calibrated, micOn }
}
