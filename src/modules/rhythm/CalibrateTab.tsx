import { useEffect, useRef, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { onOnset, startMic, useMic } from '../../audio/mic'
import { calibrate, offsetsMs } from '../../audio/timing'
import { Panel } from '../../ui/Field'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { BeatLights, button, PlayButton } from './parts'
import { useRhythm } from './store'
import { useMetronome } from './useMetronome'

// One count-in bar, then 4 bars (16 clicks) to play along with; the bars after that stay silent.
const CAL: MetronomeConfig = {
  bpm: 80,
  beats: 4,
  subdivision: 1,
  accent: true,
  backbeat: false,
  gap: { on: 5, off: 1e6 },
}
const PLAY_BARS = 4
// shortcut: hits over 300 ms late are not matched (long Bluetooth chains), widen the reach if one shows up.
const REACH = 0.35

type Result = ReturnType<typeof calibrate> & { heard: number }

/** Play along with 16 clicks; the median delay from click to heard hit is the round trip on this device. */
export function CalibrateTab() {
  const status = useMic((m) => m.status)
  const { inputId, latencyMs, set } = useSettings()
  const volume = useRhythm((r) => r.volume)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const { run, click } = useMetronome(running ? CAL : null, volume)
  const hits = useRef<number[]>([])
  useKeys({ ' ': () => status === 'on' && setRunning((r) => !r) })

  useEffect(() => {
    if (!running) return
    hits.current = []
    return onOnset((t) => void hits.current.push(t))
  }, [running])

  const done = running && !!click && click.bar > PLAY_BARS
  useEffect(() => {
    if (!done || !run.current) return
    const grid = run.current.clicks.filter((c) => c.bar >= 1 && c.bar <= PLAY_BARS).map((c) => c.time)
    const offsets = offsetsMs(hits.current, grid, 0, REACH)
    const r = calibrate(offsets)
    if (r.ok) set({ latencyMs: Math.max(0, r.latencyMs) })
    setResult({ ...r, heard: offsets.length })
    setRunning(false)
  }, [done, run, set])

  const counting = click && click.bar === 0
  return (
    <>
      <Panel title="Latency calibration">
        <p className="text-lg text-muted">
          Every speaker, interface and browser adds a delay between the click and the moment the app hears
          you. Play along once and timing scores take it off.
        </p>
        <ol className="list-decimal pl-6 text-base text-ink">
          <li>Use the speakers or headphones and the input you practice with.</li>
          <li>Four clicks count you in. Then play a short muted note right on each of the next 16 clicks.</li>
          <li>Keep it steady: the middle of your hits counts, so one stray hit doesn't matter.</li>
        </ol>
        <p className="text-base text-muted tabular-nums">
          {latencyMs === null
            ? 'Not calibrated on this device yet.'
            : `Current latency: ${Math.round(latencyMs)} ms.`}
        </p>
        {status !== 'on' ? (
          <div>
            <button type="button" className={button} onClick={() => startMic(inputId || undefined)}>
              Turn the mic on
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-6">
            <PlayButton
              playing={running}
              onClick={() => {
                setResult(null)
                setRunning((r) => !r)
              }}
            />
            <BeatLights beats={4} click={click} accent silent={() => false} />
            <p className="text-lg tabular-nums">
              {!click
                ? ''
                : counting
                  ? `Count in: ${click.beat + 1}`
                  : `Play: ${(click.bar - 1) * 4 + click.beat + 1} of 16`}
            </p>
          </div>
        )}
      </Panel>
      {result && (
        <Panel title="Result">
          <p className="text-lg" role="status">
            {result.ok
              ? `Latency ${Math.round(Math.max(0, result.latencyMs))} ms (your hits were within ${Math.round(result.spreadMs)} ms of each other). Saved for this device.`
              : result.heard < 8
                ? `Heard ${result.heard} of 16 hits. Turn the input up or play a little harder, then try again.`
                : result.latencyMs < -15
                  ? `Your hits landed about ${Math.round(-result.latencyMs)} ms before the clicks. Try again, playing right on each click rather than ahead of it.`
                  : `The hits were spread over ${Math.round(result.spreadMs)} ms, so the measurement isn't reliable. Try again, keeping each hit short and steady.`}
          </p>
        </Panel>
      )}
    </>
  )
}
