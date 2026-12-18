import { useEffect, useRef, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { onOnset, useMic } from '../../audio/mic'
import { calibrate, offsetsMs } from '../../audio/timing'
import { Panel } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { useSettings } from '../../ui/settings'
import { Readout, Verdict } from '../../ui/Verdict'
import { useKeys } from '../../ui/useKeys'
import { BeatLights, PlayButton } from './parts'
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

/** What the run measured, or why it couldn't (never a "fail": the player tries again). */
function ResultVerdict({ result }: { result: Result }) {
  const ms = (x: number) => Math.round(x)
  if (result.ok)
    return (
      <Verdict
        kind="pass"
        size="lg"
        title={`Latency ${ms(Math.max(0, result.latencyMs))} ms`}
        detail={`Your hits were within ${ms(result.spreadMs)} ms of each other. Saved for this device.`}
      />
    )
  const why =
    result.heard < 8
      ? `Heard ${result.heard} of 16 hits. Turn the input up or play a little harder.`
      : result.latencyMs < -15
        ? `Your hits landed about ${ms(-result.latencyMs)} ms before the clicks. Play right on each click rather than ahead of it.`
        : `The hits were spread over ${ms(result.spreadMs)} ms, so the measurement isn't reliable. Keep each hit short and steady.`
  return <Verdict kind="unsure" size="lg" title="Not sure, try again" detail={why} />
}

/** Play along with 16 clicks; the median delay from click to heard hit is the round trip on this device. */
export function CalibrateTab() {
  const status = useMic((m) => m.status)
  const { latencyMs, set } = useSettings()
  const volume = useRhythm((r) => r.volume)
  const [running, setRunning] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const { run, click } = useMetronome(running ? CAL : null, volume)
  const hits = useRef<number[]>([])
  const toggle = () => {
    setResult(null)
    setRunning((r) => !r)
  }
  const key = () => status === 'on' && toggle()
  useKeys({ ' ': key, ArrowRight: key })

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
      {result && (
        // Long reasons wrap under the title on a phone.
        <div className="[&>p]:flex-wrap [&>p]:gap-y-1">
          <ResultVerdict result={result} />
        </div>
      )}
      {status === 'on' && (
        <section aria-label="Play along" className="flex max-w-lg flex-col gap-4">
          <div className="flex min-h-12 items-end justify-between gap-4">
            {click ? (
              <Readout
                value={counting ? click.beat + 1 : (click.bar - 1) * 4 + click.beat + 1}
                unit={counting ? 'count-in' : 'of 16'}
              />
            ) : (
              <p className="text-lg text-muted">16 clicks to play along with.</p>
            )}
            <p className="text-right text-lg font-extrabold" aria-live="polite">
              {!click ? '' : counting ? 'Get ready' : 'Play on each click'}
            </p>
          </div>
          <BeatLights size="lg" beats={4} click={click} accent silent={() => false} />
          <PlayButton
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            playing={running}
            onClick={toggle}
            className="self-start phone:self-stretch"
          />
        </section>
      )}
      <MicOff>Calibration listens for your hits, so it needs the mic.</MicOff>
      <Panel title="Latency calibration">
        <div className="flex items-baseline gap-3">
          <span className="text-base text-muted">This device</span>
          {latencyMs === null ? (
            <span className="text-lg font-extrabold">Not calibrated yet</span>
          ) : (
            <Readout size="md" value={Math.round(latencyMs)} unit="ms" />
          )}
        </div>
        <p className="text-lg text-muted">
          Every speaker, interface and browser adds a delay between the click and the moment the app hears
          you. Play along once and timing scores take it off.
        </p>
        <ol className="flex list-decimal flex-col gap-1 pl-6 text-base text-ink">
          <li>Use the speakers or headphones and the input you practice with.</li>
          <li>Four clicks count you in. Then play a short muted note right on each of the next 16 clicks.</li>
          <li>Keep it steady: the middle of your hits counts, so one stray hit doesn't matter.</li>
        </ol>
      </Panel>
    </>
  )
}
