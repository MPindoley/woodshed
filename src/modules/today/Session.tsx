import { Activity, useEffect, useEffectEvent, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { playNotes } from '../../audio/pluck'
import { saveSession, type PracticeSession } from '../../data/db'
import { localDate } from '../../practice/calendar'
import type { Block, Length, Routine } from '../../practice/routine'
import { CallTab } from '../ear/CallTab'
import { DegreesDrill } from '../ear/DegreesTab'
import { IntervalsTab } from '../ear/IntervalsTab'
import { SingTab } from '../ear/SingTab'
import { ReviewBlock } from '../review/ReviewBlock'
import type { TakeNote } from '../solo/SoloDrill'
import { TodayCreate, TodaySolo } from '../solo/TodaySolo'
import { ClimbDrill } from '../triads/ClimbDrill'
import { Tuner } from '../tuner/Tuner'
import { Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { HintContext, type HintLevel } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Confirm } from './Confirm'
import { GrooveBlock } from './GrooveBlock'
import { Reflect, type Reflection } from './Reflect'
import { useRunning } from './running'
import { useHint, useLadder } from './useAdaptive'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'
/** Seconds the time-up card counts down before the next block starts by itself. */
const COUNTDOWN = 5
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * A running session: a bar with the block, time left and what's next; the block's drill below it. While a
 * block runs its drill owns Space and the arrows. When time is up the drill gives way to a card that grades a
 * take still waiting for one (→ / ←), then counts down to the next block (→ or Space starts it now, ← holds).
 * The last block (Reflect) ends the session when its time is up. Pause hides the drill, which silences it and
 * stops a take in progress (kept to grade); → resumes. Ending or leaving the session asks first.
 */
export function Session(props: {
  routine: Routine
  length: Length
  /** Date.now() at Start. */
  started: number
  /** The session's saved row (made at Start, so attempts can point to it). */
  id: number | undefined
  guitar: PracticeSession['guitar']
  /** Real seconds per routine minute (60, or a few in tests). */
  secondsPerMinute: number
  onEnd: () => void
}) {
  const { routine, length, started, guitar, secondsPerMinute, onEnd } = props
  const [i, setI] = useState(0)
  /** Seconds this block ran before the current stretch. */
  const [banked, setBanked] = useState(0)
  /** performance.now() when the current stretch began; null while paused. */
  const [since, setSince] = useState<number | null>(() => performance.now())
  const [now, setNow] = useState(() => performance.now())
  const [up, setUp] = useState(false)
  /**
   * The last take and the block it came from, shown (and graded if it still needs it) on that block's time-up
   * card. A drill reports its take as it unmounts, after the next block has begun: the block number keeps it
   * off the next block's card.
   */
  const [last, setLast] = useState<{ block: number; take: TakeNote } | null>(null)
  const [ending, setEnding] = useState(false)
  /** Seconds left on the time-up card's countdown; null while held or grading. */
  const [count, setCount] = useState<number | null>(null)
  const reflection = useRef<Reflection>({ note: '' })
  const played = useRef<PracticeSession['blocks']>([])
  const saving = useRef(Promise.resolve(props.id))

  const block = routine.blocks[i]!
  const take = last?.block === i ? last.take : null
  const paused = since === null
  const next = routine.blocks[i + 1]
  const total = block.minutes * secondsPerMinute
  // Hint fade: the neck strips its labels as the climb and the solo lane go right. It holds through the
  // time-up card, where a take may still be graded.
  const hint = useHint(
    block.id === 'climb' ? 'triads-climb' : block.id === 'solo' ? `solo-${routine.solo.card}` : null,
  )
  const left = up ? 0 : Math.max(0, Math.ceil(total - banked - (since === null ? 0 : (now - since) / 1000)))

  /** Record this block's time and save the session (saves run one after another, so the row keeps its id). */
  const finishBlock = (extra: Partial<PracticeSession> = {}) => {
    const seconds = Math.round(banked + (since === null ? 0 : (performance.now() - since) / 1000))
    if (seconds > 0) played.current = [...played.current, { id: block.id, seconds }]
    const blocks = played.current
    if (!blocks.length) return saving.current
    saving.current = saving.current
      .then((id) => saveSession({ id, date: localDate(started), started, length, guitar, blocks, ...extra }))
      .catch((e: unknown) => {
        console.warn('Could not save the session', e)
        return undefined
      })
    return saving.current
  }

  const advance = () => {
    if (!next) return
    if (!up) void finishBlock()
    setI(i + 1)
    setBanked(0)
    setSince(performance.now())
    setNow(performance.now())
    setUp(false)
    setCount(null)
  }
  const pause = () => {
    setBanked(banked + (performance.now() - since!) / 1000)
    setSince(null)
  }
  const resume = () => {
    setSince(performance.now())
    setNow(performance.now())
  }
  const end = async (extra?: Partial<PracticeSession>) => {
    if (up) await saving.current
    else await finishBlock(extra)
    onEnd()
  }
  const timeUp = useEffectEvent(() => {
    if (!next) return void end(reflectionOf(reflection.current))
    void finishBlock()
    setUp(true)
    setCount(COUNTDOWN)
    playNotes([79, 84], 0.15)
  })
  useEffect(() => {
    if (since === null || up) return
    const tick = setInterval(() => setNow(performance.now()), 250)
    const end = setTimeout(timeUp, (total - banked) * 1000 - (performance.now() - since))
    return () => {
      clearInterval(tick)
      clearTimeout(end)
    }
  }, [since, up, total, banked])

  // The countdown waits while a take still needs its grade.
  const grading = up && !!take?.grade
  const startNext = useEffectEvent(() => advance())
  useEffect(() => {
    if (count === null || grading) return
    const t = setTimeout(() => (count <= 1 ? startNext() : setCount(count - 1)), 1000)
    return () => clearTimeout(t)
  }, [count, grading])

  // While a session runs the shell hides its page links; any other way out (back, a typed URL, closing the
  // tab) asks first.
  useEffect(() => {
    useRunning.setState({ running: true })
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => {
      useRunning.setState({ running: false })
      window.removeEventListener('beforeunload', ask)
    }
  }, [])
  // The routine's hint level, shown locked in the Neck sheet (outside this session's HintContext).
  useEffect(() => {
    useRunning.setState({ hint })
    return () => useRunning.setState({ hint: null })
  }, [hint])
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname,
  )

  useKeys(
    !up
      ? paused
        ? { ' ': resume, ArrowRight: resume }
        : {}
      : grading
        ? { ArrowRight: () => take.grade!(true), ArrowLeft: () => take.grade!(false) }
        : { ' ': advance, ArrowRight: advance, ArrowLeft: () => setCount(count === null ? COUNTDOWN : null) },
  )

  return (
    <div data-session className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-panel px-6 py-3">
        <div>
          <p className="text-lg">
            <span className="text-muted">
              Block {i + 1} of {routine.blocks.length} ·{' '}
            </span>
            <span className="font-semibold">{block.title}</span>
          </p>
          <p className="text-base text-muted">
            {block.goal}
            {hint && ` · Neck: ${HINT_WORDS[hint]}`}
          </p>
        </div>
        <p className="text-4xl font-semibold tabular-nums">
          <span className="sr-only">Time left </span>
          {clock(left)}
          {paused && <span className="ml-3 text-lg font-normal text-muted">paused</span>}
        </p>
        {next && <p className="text-lg text-muted">Next: {next.title}</p>}
        <div className="ml-auto flex gap-2">
          {next && !up && (
            <button type="button" className={button} onClick={paused ? resume : pause}>
              {paused ? 'Resume' : 'Pause'}
            </button>
          )}
          {next && (
            <button type="button" className={button} onClick={advance}>
              Next block
            </button>
          )}
          <button type="button" className={button} onClick={() => setEnding(true)}>
            End session
          </button>
        </div>
      </div>
      {ending && (
        <Confirm
          title="End the session now?"
          leave="End session"
          onKeep={() => setEnding(false)}
          onLeave={() => void end()}
        />
      )}
      {blocker.state === 'blocked' && (
        <Confirm
          title="Leave the session?"
          leave="End session and leave"
          onKeep={() => blocker.reset()}
          onLeave={() => {
            // Save first (it starts at once), then leave: leaving unmounts the session.
            void end()
            blocker.proceed()
          }}
        />
      )}
      <div className="min-h-0 flex-1">
        {up && next ? (
          <UpNext
            done={block}
            next={next}
            onStart={advance}
            take={take}
            count={count}
            onHold={() => setCount(count === null ? COUNTDOWN : null)}
          />
        ) : (
          <>
            {paused && (
              <Page title={`${block.title}: paused`}>
                <section className="flex flex-col items-start gap-4 rounded-xl border border-line bg-panel p-8 phone:p-5">
                  <p className="text-2xl">Paused. The drill is silent and not listening until you resume.</p>
                  <Button variant="primary" size="lg" kbd="ArrowRight" onClick={resume}>
                    Resume
                  </Button>
                </section>
              </Page>
            )}
            {/* Hidden while paused: the drill keeps its state, but its effects stop (band, click, drone, mic,
                keys), and a take in progress stops and keeps its readout. */}
            <Activity mode={paused ? 'hidden' : 'visible'}>
              <HintContext value={hint}>
                <BlockView
                  key={i}
                  block={block}
                  routine={routine}
                  onReflect={(r) => void end(reflectionOf(r))}
                  onReflectChange={(r) => (reflection.current = r)}
                  onTake={(t) => setLast({ block: i, take: t })}
                />
              </HintContext>
            </Activity>
          </>
        )}
      </div>
    </div>
  )
}

function BlockView(props: {
  block: Block
  routine: Routine
  onReflect: (r: Reflection) => void
  onReflectChange: (r: Reflection) => void
  onTake: (t: TakeNote) => void
}) {
  const { block, routine } = props
  switch (block.id) {
    case 'tune':
      return <Tuner />
    case 'groove':
      return <GrooveBlock drill={routine.groove} />
    case 'review':
      return <ReviewBlock tonic={routine.key} />
    case 'climb':
      return <ClimbDrill header={null} initialKey={routine.key} initialSet={routine.set} />
    case 'ear':
      return routine.ear === 'degrees' ? (
        <DegreesDrill tonic={routine.key} set="major" title="Drone degrees" />
      ) : routine.ear === 'intervals' ? (
        <IntervalsTab header={null} />
      ) : (
        <SingTab keyOf={{ tonic: routine.key, mode: 'major' }} header={null} />
      )
    case 'vocab':
      return <Vocab tonic={routine.key} />
    case 'solo':
      return <TodaySolo routine={routine} onTake={props.onTake} />
    case 'create':
      return <TodayCreate routine={routine} onTake={props.onTake} />
    case 'reflect':
      return <Reflect onFinish={props.onReflect} onChange={props.onReflectChange} />
  }
}

const HINT_WORDS: Record<HintLevel, string> = {
  full: 'full labels',
  dots: 'dots only',
  ghost: 'faint dots',
  hidden: 'hidden',
}

/** Call and response on the tempo ladder, started by itself. */
function Vocab({ tonic }: { tonic: string }) {
  const [bpm, set] = useLadder('ear-call-', 100)
  return bpm === null ? null : <CallTab tonic={tonic} header={null} tempo={{ bpm, set }} />
}

const reflectionOf = ({ rating, note }: Reflection) => ({ rating, note: note || undefined })

function UpNext(props: {
  done: Block
  next: Block
  onStart: () => void
  onHold: () => void
  take: TakeNote | null
  count: number | null
}) {
  const { done, next, onStart, onHold, take, count } = props
  return (
    <Page title={`${done.title}: time`}>
      <section className="flex flex-col items-start gap-4 rounded-xl border border-line bg-panel p-8 phone:p-5">
        {take && <p className="text-lg">Last take: {take.summary}</p>}
        {take?.grade ? (
          <div role="group" aria-label="Grade the last take" className="flex flex-col gap-3">
            <p className="text-2xl font-semibold">How was that take?</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`${button} text-lg`} onClick={() => take.grade!(true)}>
                Got it (→)
              </button>
              <button type="button" className={`${button} text-lg`} onClick={() => take.grade!(false)}>
                Missed (←)
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="text-2xl">
              Next: <span className="font-semibold">{next.title}</span>, {next.minutes} min
            </p>
            <p className="text-lg text-muted">{next.goal}</p>
            <p className="text-lg tabular-nums" aria-live="polite">
              {count === null ? 'Held.' : `Starting in ${count} s.`}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onStart}
                className="rounded-lg bg-accent px-8 py-4 text-2xl font-semibold text-bg"
              >
                Start now (→)
              </button>
              <button type="button" className={`${button} text-lg`} onClick={onHold}>
                {count === null ? 'Count down again (←)' : 'Hold (←)'}
              </button>
            </div>
          </>
        )}
      </section>
    </Page>
  )
}
