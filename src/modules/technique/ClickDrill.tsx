import { useMemo, useRef, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { REP_BARS, grooveRep } from '../../practice/adaptive'
import { music } from '../../ui/music'
import { useNeck, useSettings } from '../../ui/settings'
import { Readout, Verdict } from '../../ui/Verdict'
import { BeatLights, BpmControl, TimingStrip } from '../rhythm/parts'
import { useRhythm } from '../rhythm/store'
import { useMetronome, useOffsets } from '../rhythm/useMetronome'
import { playSteps } from './demo'
import { chordShape, pattern } from './drills'
import { Frame, type DrillProps } from './Frame'
import { useGrade } from './useGrade'

/**
 * Travis picking, thumb percussion and palm muting against the click, in 8-bar reps like Today's groove block. The
 * click's grid is the beat (8ths for palm muting), so with Travis the fingers' off-beat notes fall outside it and
 * only the thumb is timed. A clean rep (80% within ±30 ms, after calibration) is the mic's pass.
 */
export function ClickDrill(drill: DrillProps) {
  const neck = useNeck()
  const { id, tonic } = drill
  const shape = useMemo(() => chordShape(tonic, neck), [tonic, neck])
  const bass = shape.slice(0, 1)
  const perBeat = id === 'mute' ? 2 : 1
  // The demo's steps: 8ths for Travis and palm muting, quarters for the slap (an empty step).
  const steps =
    id === 'travis' ? pattern(shape, 'travis') : id === 'mute' ? Array(8).fill(bass) : [bass, [], bass, []]
  const volume = useRhythm((r) => r.volume)
  const micOn = useMic((m) => m.status === 'on')
  const calibrated = useSettings((s) => s.latencyMs !== null)
  const [bpm, setBpm] = useState(id === 'mute' ? 90 : 70)
  const [running, setRunning] = useState(false)
  const [stopped, setStopped] = useState(false)
  const [reps, setReps] = useState<{ n: number; clean: boolean; line: string }[]>([])
  const hits = useRef<number[]>([])
  const cfg = useMemo<MetronomeConfig | null>(
    () =>
      running
        ? {
            bpm,
            beats: 4,
            subdivision: perBeat,
            silentSubs: true,
            accent: id !== 'percussion',
            backbeat: id === 'percussion',
          }
        : null,
    [running, bpm, perBeat, id],
  )
  const toggle = () => {
    setStopped(running)
    setRunning(!running)
  }
  const heading = {
    travis: `Travis picking on ${tonic}`,
    percussion: 'Thumb slap on 2 and 4',
    mute: `Palm-muted 8ths on ${bass[0]?.note ?? tonic}`,
  }[id as 'travis' | 'percussion' | 'mute']
  const grade = useGrade(
    id,
    `${heading} at ${bpm} bpm`,
    () => playSteps(steps, 60 / bpm / (steps.length / 4), id === 'mute'),
    (ok) => {
      setStopped(false)
      setReps([])
      drill.onDone?.(ok)
    },
    { running, stopped, toggle },
  )
  const { pass } = grade
  const { run, click } = useMetronome(cfg, volume, (bar) => {
    if (bar === 0) hits.current = []
    else if (bar % REP_BARS === 0) {
      const r = grooveRep(hits.current, calibrated)
      const n = hits.current.length
      hits.current = []
      if (!r) return
      const clean = r.result === 'pass'
      if (clean) pass({ ms: r.ms, bpm })
      setReps((rs) => [
        ...rs,
        {
          n: rs.length + 1,
          clean,
          line: clean
            ? `clean, ${n} hits`
            : calibrated
              ? `${n} hits, not clean yet`
              : `${n} hits, not timed until latency is calibrated`,
        },
      ])
    }
  })
  const { offsets, clear } = useOffsets(run, running && micOn, (ms) => hits.current.push(ms))
  const latest = reps.at(-1)

  return (
    <Frame
      drill={drill}
      grade={grade}
      take={{ running, stopped, toggle }}
      heading={heading}
      settings={{ label: 'Tempo', summary: `${bpm} bpm`, body: <BpmControl bpm={bpm} onChange={setBpm} /> }}
      mic="With the mic on, it times each beat against the click."
      check={
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-x-10 gap-y-4">
            <Readout value={bpm} unit="bpm" />
            <BeatLights
              beats={4}
              click={click}
              accent={id !== 'percussion'}
              silent={(b) => id === 'percussion' && b % 2 === 0}
            />
          </div>
          <p className="text-xl font-extrabold" aria-live="polite">
            {click
              ? `Rep ${reps.length + 1} · bar ${(click.bar % REP_BARS) + 1} of ${REP_BARS}`
              : stopped
                ? 'Stopped'
                : 'Ready'}
          </p>
          {micOn && (running || offsets.length > 0) && (
            <TimingStrip offsets={offsets} calibrated={calibrated} onClear={clear} />
          )}
        </div>
      }
      status={
        grade.micPass ? (
          <Verdict kind="pass" title="Heard it" detail={`a clean rep at ${grade.micPass.bpm} bpm`} />
        ) : latest ? (
          <Verdict kind="unsure" title={`Rep ${latest.n}`} detail={latest.line} />
        ) : running && micOn && !calibrated ? (
          <Verdict
            kind="info"
            title="Listening…"
            detail="calibrate on the Rhythm page so the mic can call a rep clean"
          />
        ) : null
      }
      board={{
        notes: id === 'travis' ? shape : bass,
        label: `${music(tonic)} chord`,
        caption:
          id === 'travis'
            ? `${music(tonic)}: thumb on strings ${bass[0]?.string} and 4, fingers on 2 and 1`
            : `Bass note ${bass[0] ? music(bass[0].note) : ''}, string ${bass[0]?.string}`,
      }}
    />
  )
}
