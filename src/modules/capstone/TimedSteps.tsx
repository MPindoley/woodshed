import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { checkNote } from '../../audio/check'
import { click, startClock } from '../../audio/clock'
import type { MetronomeConfig } from '../../audio/metronome'
import { onNote, onStrum, useMic } from '../../audio/mic'
import { audio } from '../../audio/pluck'
import { playRecording, startRecording, type Recording } from '../../audio/recorder'
import { stringFrets } from '../../theory/voicings'
import { Actions, Button, Check } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useNeck, useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { CaptionedNeck } from '../chord-lab/parts'
import { BeatLights, PlayButton } from '../rhythm/parts'
import { useRhythm } from '../rhythm/store'
import { useMetronome } from '../rhythm/useMetronome'
import { yourGrade } from '../solo/grade'
import { usePedal, useRunning } from '../today/running'
import type { Step } from '../triads/StepDrill'
import { barAt, holds } from './timed'

export interface TimedRun {
  /** Per step: the mic heard its chord inside its bar. Not heard is never a miss: the player grades. */
  heard: boolean[]
  /** The run as the mic recorded it, from before the count-in (null with the mic off). */
  take: Recording | null
}

/** Seconds after the last bar for a late strum's spectrum to arrive. */
const TAIL = 0.6

/**
 * One step a bar over a click: a bar to count in, then each step's chord on the neck and in big type. The mic
 * checks each bar for its chord (a strum, or its notes one at a time) and records the run. At the end it reports
 * what it heard and the recording; it saves nothing itself. → starts, → again stops early (nothing reported).
 * Given `onGrade`, a recorded run is graded: by the mic when every bar was heard, else → Got it or ← Not yet.
 */
export function TimedSteps(props: {
  title: string
  steps: Step[]
  bpm: number
  /** Beats a bar. */
  beats?: number
  header?: ReactNode
  setup?: ReactNode
  /** When the last bar is over (not when stopped early). */
  onDone?: (run: TimedRun) => void
  /** A parent that saves each recorded run's grade (a capstone). */
  onGrade?: (ok: boolean, source: 'mic' | 'self') => void
  /** A run played with the mic off can be graded by hand too (a course unit; a capstone needs its recording). */
  unrecorded?: boolean
  /** A new run starts: a run still waiting for its grade is dropped, ungraded. */
  onStart?: () => void
  /** Start on mount (Today). */
  auto?: boolean
}) {
  const { steps, bpm, beats = 4 } = props
  const { capo } = useNeck()
  const latencyMs = useSettings((s) => s.latencyMs)
  const volume = useRhythm((r) => r.volume)
  const micOn = useMic((m) => m.status === 'on')
  const [running, setRunning] = useState(false)
  const [heard, setHeard] = useState<boolean[]>([])
  const [done, setDone] = useState<
    (TimedRun & { t0: number; bpm: number; graded: 'pass' | 'miss' | null }) | null
  >(null)
  const [playing, setPlaying] = useState(false)
  const heardRef = useRef<boolean[]>([])
  const recorder = useRef<ReturnType<typeof startRecording> | null>(null)
  const playback = useRef<(() => void) | null>(null)
  const n = steps.length
  const barLength = (beats * 60) / bpm

  // Bar 0 counts in; after the last step two silent bars let the run end without another click.
  const cfg = useMemo<MetronomeConfig | null>(
    () =>
      running
        ? { bpm, beats, subdivision: 1, accent: true, backbeat: false, gap: { on: n + 1, off: 2 } }
        : null,
    [running, bpm, beats, n],
  )
  const { run, click: now } = useMetronome(cfg, volume)

  // A new set of steps or a new tempo stops the run and clears the last one; a tempo that moves once a run is over (the
  // ladder, on its grade) leaves its result up.
  const signature = `${beats} ${steps.map((s) => s.symbol + s.notes.map((x) => x.midi).join()).join('|')}`
  const [seen, setSeen] = useState({ signature, bpm })
  if (seen.signature !== signature || seen.bpm !== bpm) {
    setSeen({ signature, bpm })
    setRunning(false)
    if (running || seen.signature !== signature) {
      setHeard([])
      setDone(null)
    }
  }
  // When the run stops, so does its recording (a finished run has taken it already).
  useEffect(() => {
    if (!running) return
    return () => {
      recorder.current?.stop()
      recorder.current = null
    }
  }, [running])
  // Gone or hidden (Today's pause): a run in progress is cut short, nothing reported. Only a run a render has
  // shown is cut, so StrictMode's second effect pass (dev) leaves the auto start alone, as in SoloDrill.
  const cutRef = useRef(() => {})
  useEffect(() => {
    cutRef.current = running ? () => setRunning(false) : () => {}
  })
  useEffect(
    () => () => {
      cutRef.current()
      playback.current?.()
    },
    [],
  )

  // Each strum and each note, put in its bar (on the click's clock, latency taken off).
  useEffect(() => {
    if (!running || !micOn) return
    const { ctx } = audio()
    const latency = latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
    const got: number[][] = steps.map(() => [])
    const bar = (t: number) => {
      const m = run.current
      return m ? barAt({ t0: m.t0 + barLength, bar: barLength, count: steps.length }, t - latency) : null
    }
    const mark = (i: number) => {
      if (heardRef.current[i]) return
      heardRef.current = heardRef.current.map((h, k) => h || k === i)
      setHeard(heardRef.current)
    }
    const offStrum = onStrum((s) => {
      const i = bar(s.t)
      if (i !== null && holds(s.semis, steps[i]!.notes)) mark(i)
    })
    const offNote = onNote((x) => {
      const i = bar(x.t)
      if (i === null) return
      const r = checkNote(x, [steps[i]!.notes], got[i]!)
      got[i] = r.got
      if (r.pass) mark(i)
    })
    return () => {
      offStrum()
      offNote()
    }
  }, [running, micOn, steps, barLength, latencyMs, run])

  // The run's end and its grade swap the buttons around: focus that would fall to the page goes to what is next
  // (the grade, then the next run's Start). Kept on the page when nothing had it (the keys and the pedal).
  const refocus = useRef(false)
  const prompt = useRef<HTMLParagraphElement>(null)
  const playBox = useRef<HTMLSpanElement>(null)
  const keepFocus = () => (refocus.current = document.activeElement !== document.body)
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    if (document.activeElement === document.body)
      (prompt.current ?? playBox.current?.querySelector('button'))?.focus()
  })

  const waiting = !running && !!props.onGrade && !!done && !done.graded && !!(done.take || props.unrecorded)
  // A run that asks for its grade brings the buttons out from under the fold (or the neck). In a Today session the pedal
  // bar holds them already, and a page scrolled for them would hide the top of its time-up card.
  const asking = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (waiting && !useRunning.getState().running) asking.current?.scrollIntoView({ block: 'nearest' })
  }, [waiting])

  const stopPlayback = () => playback.current?.()
  const start = () => {
    if (!n) return
    keepFocus()
    stopPlayback()
    heardRef.current = steps.map(() => false)
    setHeard(heardRef.current)
    setDone(null)
    setRunning(true)
    props.onStart?.()
    if (micOn) {
      const { ctx } = audio()
      const latency = latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
      recorder.current = startRecording(
        latency,
        () => 0,
        () => {},
      )
    }
  }
  const cut = () => {
    setRunning(false)
    setHeard([])
  }

  const finish = useRef(() => {})
  useEffect(() => {
    finish.current = () => {
      keepFocus()
      const take = recorder.current?.stop() ?? null
      recorder.current = null
      const result = { heard: heardRef.current, take }
      const pass = !!take && !!props.onGrade && result.heard.every(Boolean)
      setDone({ ...result, t0: run.current?.t0 ?? 0, bpm, graded: pass ? 'pass' : null })
      setRunning(false)
      props.onDone?.(result)
      if (pass) props.onGrade!(true, 'mic')
    }
  })
  useEffect(() => {
    if (running && now && (now.bar - n - 1) * barLength + (now.beat * barLength) / beats >= TAIL)
      finish.current()
  }, [running, now, n, barLength, beats])

  // Listen back: the recording from the count-in on, with the click re-played under it.
  const listenBack = () => {
    if (playback.current) return stopPlayback()
    if (!done?.take) return
    const start = audio().ctx.currentTime + 0.15
    const source = playRecording(done.take, done.t0, start)
    const beat = 60 / done.bpm
    const total = (n + 1) * beats
    const stopClicks = startClock((from, to) => {
      for (let k = Math.max(0, Math.ceil((from - start) / beat)); k < total && start + k * beat < to; k++)
        click(start + k * beat, k % beats ? 'beat' : 'accent', volume)
    })
    const stop = () => {
      source.onended = null
      source.stop()
      stopClicks()
      playback.current = null
      setPlaying(false)
    }
    source.onended = stop
    playback.current = stop
    setPlaying(true)
  }

  const grade = (ok: boolean) => {
    keepFocus()
    setDone((d) => d && { ...d, graded: ok ? 'pass' : 'miss' })
    props.onGrade!(ok, 'self')
  }
  const toggle = () => (running ? cut() : start())
  // On a 2-button pedal → starts and stops a run, then grades it "got it"; ← grades it "not yet".
  useKeys({
    ' ': toggle,
    ArrowRight: waiting ? () => grade(true) : toggle,
    ...(waiting && { ArrowLeft: () => grade(false) }),
  })
  usePedal(waiting ? 'Not yet' : undefined, running ? 'Stop' : waiting ? 'Got it' : 'Start')
  const startRef = useRef(start)
  useEffect(() => {
    startRef.current = start
  })
  // Once per mount: Today's pause hides the run (cutting it short), and on resume → starts a new one.
  const autoStarted = useRef(false)
  useEffect(() => {
    if (!props.auto || autoStarted.current) return
    autoStarted.current = true
    startRef.current()
  }, [props.auto])

  const live = running ? now : null
  const counting = live?.bar === 0
  const at = live ? Math.min(Math.max(live.bar - 1, 0), n - 1) : 0
  const cur = steps[at]
  const next = at + 1 < n ? steps[at + 1] : undefined
  // In the last beat of a bar the next chord shows faded, so the hand can move in time.
  const coming = live && live.beat === beats - 1 ? (counting ? undefined : next) : undefined
  const place = (s: Step) => s.say ?? stringFrets([s.notes], capo)
  const count = heard.filter(Boolean).length
  // A small screen has no room for the task beside a graded run or its question.
  const brief = props.onGrade && (running || waiting) ? 'contents phone:hidden short:hidden' : 'contents'
  const play = (
    <span ref={playBox} className="contents">
      <PlayButton
        variant={waiting ? 'secondary' : 'primary'}
        size="lg"
        kbd={waiting ? ' ' : 'ArrowRight'}
        playing={running}
        onClick={running ? cut : start}
        className="self-start phone:self-stretch"
      />
    </span>
  )

  return (
    <Page
      title={props.title}
      board={
        <CaptionedNeck
          // Asked for in words, a chord isn't shown: finding it is the check.
          notes={cur && !cur.say ? cur.notes : []}
          ghosts={coming?.say ? undefined : coming?.notes}
          label={
            cur
              ? `${cur.symbol} · ${place(cur)}${coming ? ` · next, ${coming.symbol}, faded` : ''}`
              : 'No chords'
          }
        />
      }
    >
      <div className={brief}>{props.header}</div>
      {cur && (
        <section aria-label="Timed run" className="flex flex-col gap-4">
          <div className={brief}>
            <p className="text-base text-muted">One chord a bar at {bpm} bpm, after a bar to count in.</p>
          </div>
          {/* Four bars a line on a phone, like a chart; wider, a 12-bar form takes one line. */}
          <ol
            className={`grid max-w-3xl grid-cols-4 gap-1.5 ${live || waiting ? '' : 'phone:order-last'} ${n === 12 ? 'md:grid-cols-12' : 'md:grid-cols-8'}`}
            aria-label="Bars"
          >
            {steps.map((s, k) => {
              const here = !!live && !counting && k === at
              return (
                <li
                  key={k}
                  aria-current={here ? 'step' : undefined}
                  // The Chip's current, done and idle looks (a bar is not a button).
                  className={`relative flex min-h-11 flex-col items-center justify-center rounded-sm px-1 py-1 ${here ? 'border-[2.5px] border-ink' : heard[k] ? 'border border-line text-muted' : 'border border-rule'}`}
                >
                  {heard[k] && <Check className="absolute top-1 left-1 size-2.5" />}
                  <span className="text-lg font-extrabold">
                    <NumberLabel label={s.number} />
                  </span>
                  <span className="text-sm">{music(s.symbol)}</span>
                  {heard[k] && <span className="sr-only">, heard</span>}
                </li>
              )
            })}
          </ol>
          {/* While a run waits for its grade, the grade comes first and the next run's start after it. */}
          {!waiting && (
            // Before a run a phone puts Start first: the first chord is on the neck too.
            <div
              className={`flex flex-wrap items-end gap-x-8 gap-y-3 ${live ? 'phone:order-first' : 'phone:order-last'}`}
              aria-live="polite"
            >
              <div className="min-w-24">
                <p className="text-sm font-semibold text-muted">
                  {counting ? 'Count-in' : live ? `Bar ${at + 1} of ${n}` : 'First'}
                </p>
                <p className="text-display font-extrabold">
                  {music(cur.symbol)}{' '}
                  <span className="font-semibold text-muted">
                    <NumberLabel label={cur.number} />
                  </span>
                </p>
                <p className="mt-1 text-xl">{place(cur)}</p>
              </div>
              <div className="min-w-20">
                <p className="text-sm font-semibold text-muted">Next</p>
                <p className="text-3xl font-extrabold text-muted">{next ? music(next.symbol) : '–'}</p>
                {next?.say && <p className="mt-1 text-base text-muted">{next.say}</p>}
              </div>
              <BeatLights beats={beats} click={live} accent silent={() => false} />
            </div>
          )}
          {!waiting && play}
          <Status>
            {done &&
              (!done.take && props.unrecorded ? (
                <Verdict
                  kind={done.graded ?? 'info'}
                  title={done.graded ? yourGrade(done.graded, 'not yet') : 'Run over'}
                  detail={`${n} bars at ${done.bpm} bpm${done.graded ? ' · saved' : ', the mic was off'}`}
                />
              ) : !done.take && props.onGrade ? (
                <Verdict
                  kind="info"
                  title="Not recorded"
                  detail="Turn the mic on and play it again to get a pass or grade it yourself."
                />
              ) : !done.take ? (
                <Verdict kind="info" title="Run over" detail={`${n} bars at ${done.bpm} bpm`} />
              ) : count === n ? (
                <Verdict
                  kind="pass"
                  title="Heard every chord"
                  detail={`${n} of ${n} bars${props.onGrade ? ' · saved' : ''}`}
                />
              ) : done.graded ? (
                <Verdict
                  kind={done.graded}
                  title={yourGrade(done.graded, 'not yet')}
                  detail={`Heard ${count} of ${n} bars · saved`}
                />
              ) : (
                <Verdict
                  kind="unsure"
                  title={`Heard ${count} of ${n} bars`}
                  detail="Listen back to judge the rest yourself."
                />
              ))}
          </Status>
          {done?.take && !running && (
            <Actions>
              <Button icon={<Icon name={playing ? 'stop' : 'play'} />} onClick={listenBack}>
                {playing ? 'Stop' : 'Listen back'}
              </Button>
            </Actions>
          )}
          {waiting && (
            <div ref={asking} className="flex flex-col gap-4">
              <p ref={prompt} tabIndex={-1} className="text-lg">
                How did it go?
              </p>
              <Actions>
                <Button kbd="ArrowLeft" onClick={() => grade(false)}>
                  Not yet
                </Button>
                <Button variant="primary" kbd="ArrowRight" onClick={() => grade(true)}>
                  Got it
                </Button>
              </Actions>
              {play}
            </div>
          )}
          <MicOff>
            With the mic on, each chord it hears is checked off and the run is recorded to listen back.
          </MicOff>
          {micOn && (
            <p className="text-base text-muted">
              Headphones help: through the speaker the mic also hears the click.
            </p>
          )}
        </section>
      )}
      {props.setup}
    </Page>
  )
}
