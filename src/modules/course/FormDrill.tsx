import { useEffect, useMemo, useRef, useState } from 'react'
import { onOnset, useMic } from '../../audio/mic'
import type { ScheduledBar } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { STYLES } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { unitExercise, unitOf } from '../../practice/course'
import { parseBars } from '../../theory/numbers'
import { Panel } from '../../ui/Field'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { realizeBars } from '../harmony/store'
import { useBacking } from '../harmony/useBacking'
import { BeatLights, PlayButton } from '../rhythm/parts'
import { usePedal } from '../today/running'
import { useLadder } from '../today/useAdaptive'
import { ALL_PARTS, BACK, BARS, BLUES, FROM_70, SILENT, comeBack, comeBackWords } from './band'
import { Tempo } from './Tempo'

interface Chorus {
  n: number
  bpm: number
  line: string
  clean: boolean
}

const EXERCISE = unitExercise('2.2')

/**
 * 2.2's drill: the 12-bar blues round and round, the band silent in bars 5 to 8. After each return on bar 9 it says how
 * far off the player's hit was. A chorus on time is saved as a pass, any other as unsure, never a miss (as the groove
 * block's reps), and moves the tempo ladder.
 */
export function FormDrill({ tonic }: { tonic: string }) {
  const micOn = useMic((m) => m.status === 'on')
  const latencyMs = useSettings((s) => s.latencyMs)
  const [bpm, setBpm] = useLadder(EXERCISE, FROM_70)
  /** What the band plays at: a new tempo waits for the last bar, so a chorus has one tempo. */
  const [tempo, setTempo] = useState(bpm)
  const [playing, setPlaying] = useState(true)
  const [choruses, setChoruses] = useState<Chorus[]>([])
  const played = useRef<ScheduledBar[]>([])
  const attacks = useRef<number[]>([])
  const bars = useMemo(() => realizeBars(parseBars(BLUES.text), { tonic, mode: 'major' }), [tonic])
  const heard = useBacking(playing && tempo !== null, {
    bars,
    style: STYLES[BLUES.style],
    bpm: tempo ?? FROM_70,
    mute: ALL_PARTS,
    silent: SILENT,
    onBar: (b) => {
      // A new run counts in: bars and hits from before it belong to no chorus.
      if (b.index < 0) {
        played.current = []
        attacks.current = []
      }
      played.current.push(b)
    },
  })
  if (tempo !== bpm && (!heard || heard.bar === BARS - 1)) setTempo(bpm)

  useEffect(() => {
    if (!playing || !micOn) return
    const { ctx } = audio()
    const latency = latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
    return onOnset((t) => attacks.current.push(t - latency))
  }, [playing, micOn, latencyMs])

  // Judged two beats after the return, once the hit nearest it has been heard.
  const judge = useRef<(chorus: number) => void>(() => {})
  useEffect(() => {
    judge.current = (chorus) => {
      const at = (bar: number) => played.current.find((b) => b.index === chorus * BARS + bar)
      const [out, back] = [at(SILENT[0]!), at(BACK)]
      const hits = attacks.current
      attacks.current = []
      if (!micOn || !out || !back || tempo === null) return
      const c = comeBack(hits, out.time, back.time, 60 / tempo)
      const timed = latencyMs !== null
      const clean = timed && c.on && c.played
      const line = timed
        ? comeBackWords(c)
        : `${c.ms === null ? 'no hit near it' : 'a hit near it'}, timed once latency is calibrated (Rhythm page)`
      setChoruses((cs) =>
        [{ n: (cs[0]?.n ?? 0) + 1, bpm: tempo, line: `Bar 9: ${line}`, clean }, ...cs].slice(0, 4),
      )
      if (!hits.length) return
      saveAttempt({
        exercise: EXERCISE,
        item: `12-bar blues in ${tonic}, bars 5–8 silent`,
        result: clean ? 'pass' : 'unsure',
        source: 'mic',
        bpm: tempo,
        ...(timed && c.ms !== null && { ms: c.ms }),
      }).catch((e: unknown) => console.warn('Could not save the attempt', e))
    }
  })
  const back = !!heard && (heard.bar > BACK || (heard.bar === BACK && heard.beat >= 2))
  const due = back ? Math.floor(heard.index / BARS) : null
  useEffect(() => {
    if (due !== null) judge.current(due)
  }, [due])

  const toggle = () => setPlaying((p) => !p)
  useKeys({ ' ': toggle, ArrowRight: toggle })
  usePedal(undefined, playing ? 'Stop' : 'Start')

  // The silent bars show no place in the form: counting them is the drill.
  const hush = !!heard && SILENT.includes(heard.bar)
  const [latest, ...older] = choruses
  return (
    <Page title={unitOf('2.2').title}>
      <section aria-label="The form" className="flex flex-col gap-5">
        <div className="flex flex-col gap-3">
          <p className="text-3xl font-extrabold phone:text-2xl" aria-live="polite">
            {!heard
              ? 'Stopped'
              : heard.index < 0
                ? 'Count-in'
                : hush
                  ? 'Bars 5 to 8: keep the time'
                  : `Bar ${heard.bar + 1} of ${BARS} · ${music(bars[heard.bar]![0]!.symbol)}`}
          </p>
          <BeatLights beats={4} click={hush ? null : heard} accent={false} silent={() => hush} />
          {/* Its line is there from the start, so the bars below stay put. */}
          <div className="min-h-[1lh]">
            <Status>
              {latest && (
                <Verdict
                  kind={latest.clean ? 'pass' : 'unsure'}
                  title={`Chorus ${latest.n} at ${latest.bpm} bpm`}
                  detail={latest.line}
                />
              )}
            </Status>
          </div>
        </div>
        <ol className="grid max-w-3xl grid-cols-4 gap-1.5" aria-label="Bars">
          {bars.map(([c], k) => {
            const out = SILENT.includes(k)
            const here = heard?.bar === k && !hush
            const look = here
              ? 'border-[2.5px] border-ink'
              : out
                ? `border border-dashed ${hush ? 'border-ink' : 'border-rule text-muted'}`
                : 'border border-rule'
            return (
              <li
                key={k}
                aria-current={here ? 'step' : undefined}
                className={`flex min-h-11 flex-col items-center justify-center rounded-sm px-1 py-1 ${look}`}
              >
                <span className="text-lg font-extrabold">
                  <NumberLabel label={c!.number} />
                </span>
                <span className="text-sm">{music(c!.symbol)}</span>
                {out && <span className="sr-only">, the band is silent</span>}
              </li>
            )
          })}
        </ol>
        <p className="max-w-3xl text-lg text-muted">
          Play chords or lines all the way through. The band drops out for bars 5 to 8: be on beat 1 of bar 9
          when it comes back.
        </p>
        <PlayButton
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          playing={playing}
          onClick={toggle}
          className="self-start phone:self-stretch"
        />
        <MicOff>Turn the mic on to hear how close your bar 9 was. The band plays without it.</MicOff>
        {micOn && (
          <p className="text-base text-muted">
            Use headphones: through the speaker the mic takes the band’s own bar 9 for yours.
          </p>
        )}
      </section>
      {older.length > 0 && (
        <Panel title="Earlier choruses">
          <ul className="flex flex-col gap-1 text-base text-muted">
            {older.map((c) => (
              <li key={c.n}>
                Chorus {c.n} at {c.bpm} bpm. {c.line}
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {bpm !== null && <Tempo bpm={bpm} onChange={setBpm} />}
    </Page>
  )
}
