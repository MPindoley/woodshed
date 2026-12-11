import { useMemo, useRef, useState } from 'react'
import type { MetronomeConfig } from '../../audio/metronome'
import { useMic } from '../../audio/mic'
import { summarize } from '../../audio/timing'
import { saveAttempt } from '../../data/db'
import { REP_BARS, grooveRep } from '../../practice/adaptive'
import { ROTATIONS, type GrooveDrill } from '../../practice/routine'
import { Panel } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { BeatLights, BpmControl, PlayButton, TimingStrip } from '../rhythm/parts'
import { useRhythm } from '../rhythm/store'
import { useMetronome, useOffsets } from '../rhythm/useMetronome'
import { useLadder } from './useAdaptive'

const TARGET: Record<GrooveDrill, number> = { motion: 100, gap: 90 }
const COUNT = ['1', 'e', '&', 'a']
const GAP = { on: 2, off: 2 }

interface Rep {
  n: number
  bpm: number
  line: string
}

/**
 * Today's groove block: constant-motion 16ths or the gap click, in 8-bar reps on the tempo ladder. It starts by
 * itself; → (or Space) stops and starts it. Each rep the mic heard is saved: clean (80% within ±30 ms) is a
 * pass, anything else is unsure, never a miss.
 */
export function GrooveBlock({ drill }: { drill: GrooveDrill }) {
  const exercise = ROTATIONS.groove[drill]
  const volume = useRhythm((r) => r.volume)
  const micOn = useMic((m) => m.status === 'on')
  const calibrated = useSettings((s) => s.latencyMs !== null)
  const [bpm, setBpm] = useLadder(exercise, TARGET[drill])
  const [playing, setPlaying] = useState(true)
  const [reps, setReps] = useState<Rep[]>([])
  const hits = useRef<number[]>([])
  const cfg = useMemo<MetronomeConfig | null>(
    () =>
      bpm === null
        ? null
        : drill === 'motion'
          ? { bpm, beats: 4, subdivision: 4, silentSubs: true, accent: false, backbeat: true }
          : { bpm, beats: 4, subdivision: 1, accent: true, backbeat: false, gap: GAP },
    [drill, bpm],
  )

  const endRep = (at: number) => {
    const offsets = hits.current
    hits.current = []
    const r = grooveRep(offsets, calibrated)
    if (!r) return
    const s = summarize(offsets)
    saveAttempt({ exercise, item: `${REP_BARS} bars`, source: 'mic', bpm: at, ...r }).catch((e: unknown) =>
      console.warn('Could not save the attempt', e),
    )
    const line = `${s.onTime} of ${offsets.length} on time${r.result === 'pass' ? ', clean' : ''}`
    setReps((rs) => [{ n: (rs[0]?.n ?? 0) + 1, bpm: at, line }, ...rs].slice(0, 4))
  }
  const { run, click } = useMetronome(playing ? cfg : null, volume, (bar) => {
    // A new run starts at bar 0: hits from before it belong to no rep.
    if (bar === 0) hits.current = []
    else if (bar % REP_BARS === 0 && bpm !== null) endRep(bpm)
  })
  const { offsets, clear } = useOffsets(run, playing && micOn, (ms) => hits.current.push(ms))
  const toggle = () => setPlaying((p) => !p)
  useKeys({ ' ': toggle, ArrowRight: toggle })

  const bar = click ? (click.bar % REP_BARS) + 1 : null
  const silent = drill === 'gap' && !!click && click.bar % (GAP.on + GAP.off) >= GAP.on
  return (
    <Page title={drill === 'motion' ? 'Constant motion' : 'Gap click'}>
      <Controls>
        <PlayButton playing={playing} onClick={toggle} />
        {bpm !== null && <BpmControl bpm={bpm} onChange={setBpm} />}
      </Controls>
      <section aria-label="Beat" className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-6">
        <div className="flex flex-wrap items-center gap-6">
          <BeatLights
            beats={4}
            click={click}
            accent={drill === 'gap'}
            silent={(b) => drill === 'motion' && b % 2 === 0}
          />
          <p className="text-2xl tabular-nums" aria-live="polite">
            {bar === null ? 'Stopped.' : `Rep ${(reps[0]?.n ?? 0) + 1} · bar ${bar} of ${REP_BARS}`}
            {silent && <span className="text-accent"> · silent bar: keep playing</span>}
          </p>
        </div>
        <p className="text-lg text-muted">
          {drill === 'motion'
            ? `Down on every number and &, up on every e and a (${COUNT.join(' ')}); the click is on 2 and 4.`
            : `Two bars of clicks, then two silent bars: keep the time through the silence.`}{' '}
          Three clean reps in a row add 4 bpm; two that aren't take 8 off.
        </p>
      </section>
      {micOn ? (
        <TimingStrip offsets={offsets} calibrated={calibrated} onClear={clear} />
      ) : (
        <p className="text-base text-muted">Turn the mic on to score the reps. The click runs without it.</p>
      )}
      {reps.length > 0 && (
        <Panel title="Reps">
          <ul className="flex flex-col gap-1 text-lg tabular-nums">
            {reps.map((r) => (
              <li key={r.n}>
                Rep {r.n} at {r.bpm} bpm: {r.line}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Page>
  )
}
