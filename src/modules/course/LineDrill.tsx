import { useEffect, useRef, useState } from 'react'
import { onOnset, useMic } from '../../audio/mic'
import { audio } from '../../audio/pluck'
import { playRecording, startRecording, type Recording } from '../../audio/recorder'
import { saveAttempt } from '../../data/db'
import { saveTake, starTake } from '../../data/recordings'
import { checkExercise, unitExercise, unitOf } from '../../practice/course'
import { judgeHits, judgeNotes, lineResult, type LineResult } from '../../practice/line'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Icon } from '../../ui/icons'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useNeck, useSettings } from '../../ui/settings'
import { StandardTuning } from '../../ui/StandardTuning'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { BeatLights, BpmControl, CalibrateLink } from '../rhythm/parts'
import { yourGrade } from '../solo/grade'
import { usePedal, useRunning } from '../today/running'
import { useLadder } from '../today/useAdaptive'
import { LickNeck, LickTab } from '../vocab/LickTab'
import { Notation } from '../vocab/Notation'
import { useLickPlayer } from '../vocab/useLickPlayer'
import { checkLine, drillLine, LINE_BPM, resultWords, type Line, type LineUnitId } from './lines'
import type { UnitProps } from './UnitBlock'

const warn = (e: unknown) => console.warn('Could not save', e)
const PAGE = { melody: 'melody', rhythm: 'rhythm', study: 'tab' } as const

/** Room for the sticky bars over a line scrolled to the top, past what the page already leaves (px). */
function clearance() {
  const bars = [...document.querySelectorAll<HTMLElement>('header.band')].filter(
    (h) => getComputedStyle(h).position === 'sticky',
  )
  const own = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0
  return bars.reduce((sum, h) => sum + h.offsetHeight, 8) - own
}

/** A run that has ended: what was heard, its recording (null with the mic off) and its grade once given. */
interface Ended {
  line: Line
  bpm: number
  /** The line's first beat on the audio clock. */
  t0: number
  rec: Recording | null
  words: string
  work?: LineResult['work']
  /** A check's saved recording. */
  saved?: Promise<number | undefined>
  grade?: { ok: boolean; by: 'mic' | 'self' }
}

/**
 * A written line played in time: a bar to count in, the line over the click, a beat for a late last note. The mic
 * records the run and can pass it (saved at once); otherwise the player says how it went. → starts, stops (nothing is
 * saved) and says "got it"; ← plays the line, or says "missed". A line read at sight is heard only after its try, and
 * is new every time. A drill climbs its tempo ladder to the check's tempo; the check runs at it.
 */
export function LineDrill({
  unit,
  check,
  tonic,
  day,
  clean,
  onTake,
}: Omit<UnitProps, 'unit'> & {
  unit: LineUnitId
  /** The unit's clean lines saved so far. */
  clean: number
}) {
  const neck = useNeck()
  const setSettings = useSettings((s) => s.set)
  const latencyMs = useSettings((s) => s.latencyMs)
  const micOn = useMic((m) => m.status === 'on')
  const inSession = useRunning((s) => s.running)
  const [ladder, setLadder] = useLadder(unitExercise(unit), LINE_BPM[unit])
  const bpm = check ? LINE_BPM[unit] : ladder
  const draw = (n: number) => {
    // Written for standard tuning, like the licks; the runs move with the capo.
    const d = { tonic, neck: { capo: neck.capo, frets: neck.frets } }
    return check ? checkLine(unit, d) : drillLine(unit, { ...d, day, n, clean })
  }
  const [n, setN] = useState(0)
  const [line, setLine] = useState(() => draw(0))
  const [phase, setPhase] = useState<'ready' | 'run' | 'grade' | 'done'>('ready')
  /** What sounds between runs: the app's own playing, or the last run played back. */
  const [sound, setSound] = useState<'demo' | 'back' | null>(null)
  const [ended, setEnded] = useState<Ended | null>(null)
  const [stopped, setStopped] = useState(false)
  const player = useLickPlayer()
  const run = useRef<{
    t0: number
    bpm: number
    stop: () => { rec: Recording | null; hits: number[] }
  } | null>(null)
  const source = useRef<AudioBufferSourceNode | null>(null)

  const { view, perBeat } = line
  const unseen = view === 'melody' || view === 'rhythm'
  const bar = 4 * perBeat
  // A run stops with its last note's beat; a rhythm's closing rests are part of it.
  const last = Math.max(...line.notes.map((x) => x.at + x.dur))
  const length = view === 'rhythm' ? line.bars * bar : Math.ceil(last / perBeat) * perBeat
  /** The click's run: the count-in, the line, and a beat for a late last note. */
  const clicked = (at: number) => ({
    steps: bar + length + perBeat,
    sec: 60 / at / perBeat,
    perBeat,
    click: true,
  })

  const quiet = () => {
    player.stop()
    source.current?.stop()
    source.current = null
    setSound(null)
  }
  const hear = () => {
    quiet()
    if (!bpm) return
    setSound('demo')
    player.play({ ...clicked(bpm), steps: length, notes: line.notes, onEnd: quiet })
  }
  const playBack = (e: Ended) => {
    quiet()
    if (!e.rec) return
    setSound('back')
    const { sec, ...rest } = clicked(e.bpm)
    source.current = playRecording(e.rec, e.t0 - bar * sec, player.play({ ...rest, sec, onEnd: quiet }))
  }

  const next = () => {
    quiet()
    setN(n + 1)
    setLine(draw(n + 1))
    setEnded(null)
    setStopped(false)
    setPhase('ready')
  }

  const grade = (e: Ended, ok: boolean, by: 'mic' | 'self') => {
    // A check's passing take is kept (starred), so pruning never drops it.
    if (ok) void e.saved?.then((id) => void (id !== undefined && starTake(id, true).catch(warn)))
    setEnded({ ...e, grade: { ok, by } })
    setPhase('done')
    onTake?.({ summary: e.words })
    saveAttempt({
      exercise: check ? checkExercise(unit) : unitExercise(unit),
      item: `${e.line.title}, ${e.line.detail}`,
      result: ok ? 'pass' : 'miss',
      source: by,
      bpm: e.bpm,
    }).catch(warn)
  }

  const finish = () => {
    if (!run.current) return
    const { t0, bpm: at, stop } = run.current
    run.current = null
    const { rec, hits } = stop()
    const place = { t0, sec: 60 / at / perBeat }
    // What is played in the count-in, or after the last bar, is no part of the line.
    const inLine = (t: number) => t > t0 - place.sec * perBeat && t < t0 + place.sec * length
    const heard =
      view === 'rhythm'
        ? judgeHits(line.notes, place, hits.filter(inLine))
        : judgeNotes(line.notes, place, rec?.notes ?? [])
    const result = lineResult(heard, line.mark, latencyMs !== null)
    const what = view === 'rhythm' ? 'hits' : 'notes'
    const e: Ended = {
      line,
      bpm: at,
      t0,
      rec,
      words: rec ? resultWords(result, what, !!line.mark.time) : 'Not recorded: the mic was off',
      ...(rec && { work: result.work }),
    }
    if (check && rec)
      e.saved = saveTake({
        exercise: checkExercise(unit),
        summary: `${line.title} at ${at} bpm. ${e.words}.`,
        audio: rec.audio,
        take: { latency: rec.latency },
      }).catch((err: unknown) => {
        warn(err)
        return undefined
      })
    if (rec && result.pass) return grade(e, true, 'mic')
    setEnded(e)
    setPhase('grade')
    onTake?.({
      summary: e.words,
      saved: e.saved,
      grade: (ok) => grade(e, ok, 'self'),
      ask: { about: 'card', question: 'How did it go?', left: check ? 'Not yet' : 'Missed', right: 'Got it' },
    })
  }

  const start = () => {
    if (!bpm) return
    quiet()
    setEnded(null)
    setStopped(false)
    setPhase('run')
    const { ctx } = audio()
    const latency = latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
    const hits: number[] = []
    const off = onOnset((t) => hits.push(t - latency))
    const recorder = micOn
      ? startRecording(
          latency,
          () => 0,
          () => {},
        )
      : null
    const at = clicked(bpm)
    const t0 = player.play({ ...at, onEnd: finish }) + bar * at.sec
    const stop = () => {
      off()
      return { rec: recorder?.stop() ?? null, hits }
    }
    run.current = { t0, bpm, stop }
  }
  /** Stopped early, by → or by Today's pause: nothing is graded or saved, and a line read at sight is spent. */
  const cut = () => {
    player.stop()
    run.current?.stop()
    run.current = null
    if (unseen) next()
    setPhase('ready')
    setStopped(true)
  }
  const leave = useRef(() => {})
  useEffect(() => {
    leave.current = phase === 'run' ? cut : quiet
  })
  useEffect(() => () => leave.current(), [])

  // The same line again after a miss (but never one read at sight), or where the day has only one.
  const again = !unseen && (!ended?.grade?.ok || unit === '2.1')
  const left =
    phase === 'grade'
      ? check
        ? 'Not yet'
        : 'Missed'
      : phase === 'run'
        ? undefined
        : sound === 'demo'
          ? 'Stop'
          : !unseen || phase === 'done'
            ? 'Hear it'
            : check
              ? undefined
              : 'New line'
  const right = {
    ready: 'Start',
    run: 'Stop',
    grade: 'Got it',
    done: again ? 'Go again' : 'Next',
  }[phase]
  const act = (foot: 'left' | 'right') => {
    if (phase === 'grade') {
      quiet()
      return grade(ended!, foot === 'right', 'self')
    }
    if (foot === 'right') return phase === 'run' ? cut() : phase === 'ready' || again ? start() : next()
    if (left === 'New line') next()
    else if (left === 'Stop') quiet()
    else if (left) hear()
  }
  useKeys({ ' ': () => act('right'), ArrowRight: () => act('right'), ArrowLeft: () => act('left') })
  usePedal(left, right)

  const active = phase === 'run' || sound !== null
  // The app's own playing starts on the line; a run, and its playback, count a bar in first.
  const step = player.step === null ? null : player.step - (sound === 'demo' ? 0 : bar)
  const at = step === null || step < 0 ? null : Math.min(step, length - 1)
  const barNow = at === null ? null : Math.floor(at / bar)

  // The page turns itself: to the count as a run starts, to each new line as it is reached, back to the top after.
  const top = useRef<HTMLElement>(null)
  const head = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const spot = active ? (barNow ?? 0) : null
  const was = useRef(spot)
  useEffect(() => {
    if (was.current === spot) return
    was.current = spot
    const box = sheet.current?.querySelector<HTMLElement>('[data-here]')
    const row = box ?? sheet.current?.querySelectorAll('svg')[spot ?? 0]
    // The first line stays under the count.
    const to = spot === null ? top.current : spot === 0 || box?.offsetTop === 0 ? head.current : row
    if (!to) return
    to.style.scrollMarginTop = `${clearance()}px`
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    to.scrollIntoView({ block: 'start', behavior: still ? 'auto' : 'smooth' })
  }, [spot])

  // A line up the whole neck starts the neck on its first note: a phone shows a few frets at a time.
  const frets = line.notes.map((x) => x.fret)
  const long = Math.max(...frets) - Math.min(...frets) > 5
  const showNeck = view === 'tab' || view === 'study' || (view === 'melody' && phase !== 'run' && ended)
  const { title } = unitOf(unit)
  return (
    <Page
      title={check ? `Check: ${title}` : title}
      board={
        showNeck ? (
          <LickNeck notes={line.notes} step={at ?? (long ? 0 : null)} label={line.detail} />
        ) : undefined
      }
    >
      <section ref={top} aria-label="The line" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <p className="text-3xl leading-tight font-extrabold">{music(line.title)}</p>
          <p className="text-lg text-muted">
            {music(line.detail)}
            {bpm !== null && ` · ${bpm} bpm`}
          </p>
          {check && <p className="text-base">To pass: {unitOf(unit).check.mark}.</p>}
        </div>
        <Status className="flex flex-col gap-1">
          {phase === 'grade' && ended ? (
            <>
              <Verdict
                kind={ended.rec ? 'unsure' : 'info'}
                title={`${ended.words}.`}
                detail={ended.rec ? 'Listen back if you like.' : undefined}
              />
              <p className="text-xl font-extrabold">How did it go?</p>
            </>
          ) : phase === 'done' && ended?.grade ? (
            <Verdict
              kind={ended.grade.ok ? 'pass' : 'miss'}
              title={ended.grade.by === 'mic' ? ended.words : yourGrade(ended.grade.ok ? 'pass' : 'miss')}
              detail={`at ${ended.bpm} bpm · saved`}
            />
          ) : phase === 'ready' && stopped ? (
            <Verdict kind="info" title="Stopped early." detail="Nothing was saved." />
          ) : null}
        </Status>
        <Actions>
          <Button size="lg" kbd="ArrowLeft" disabled={!left} onClick={() => act('left')}>
            {left ?? 'Hear it'}
          </Button>
          <Button
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            disabled={bpm === null}
            onClick={() => act('right')}
          >
            {right}
          </Button>
          {phase !== 'run' && ended?.rec && (
            <Button
              icon={<Icon name={sound === 'back' ? 'stop' : 'play'} />}
              onClick={() => (sound === 'back' ? quiet() : playBack(ended))}
            >
              {sound === 'back' ? 'Stop' : 'Listen back'}
            </Button>
          )}
          {phase === 'grade' && (
            <Button
              icon={<Icon name={sound === 'demo' ? 'stop' : 'play'} />}
              onClick={() => (sound === 'demo' ? quiet() : hear())}
            >
              {sound === 'demo' ? 'Stop' : 'Hear the line'}
            </Button>
          )}
        </Actions>
        {phase === 'grade' && ended?.work === 'calibrate' && !inSession && <CalibrateLink />}
        {active && (
          <div ref={head} className="flex items-center gap-4">
            <p className="min-w-32 text-xl font-extrabold">
              {barNow === null && sound !== 'demo' ? 'Count-in' : `Bar ${(barNow ?? 0) + 1} of ${line.bars}`}
            </p>
            <BeatLights
              beats={4}
              click={player.step === null ? null : { beat: Math.floor(player.step / perBeat) % 4 }}
              accent
              silent={() => false}
            />
          </div>
        )}
        <div ref={sheet}>
          {view === 'tab' ? (
            <LickTab notes={line.notes} perBeat={perBeat} current={at} label={`${line.title} as tab`} />
          ) : (
            <Notation
              notes={line.notes}
              lick={line}
              tonic={line.tonic}
              page={PAGE[view]}
              current={active ? (barNow ?? 0) : null}
            />
          )}
        </div>
      </section>
      <StandardTuning />
      {neck.capo > 0 && (view === 'melody' || view === 'study') && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <p className="text-base">Written for the open neck: take the capo off for this one.</p>
          <Button size="sm" onClick={() => setSettings({ capo: 0 })}>
            Set the capo to 0
          </Button>
        </div>
      )}
      {!check && bpm !== null && (
        <Disclosure label="Tempo" summary={`${bpm} bpm; the check runs at ${LINE_BPM[unit]}`}>
          <BpmControl bpm={bpm} onChange={setLadder} />
        </Disclosure>
      )}
      <MicOff>With the mic on, it hears the run, passes a clean one and records it to listen back.</MicOff>
      {micOn && (
        <p className="text-base text-muted">
          Headphones help: through the speaker the mic also hears the click.
        </p>
      )}
    </Page>
  )
}
