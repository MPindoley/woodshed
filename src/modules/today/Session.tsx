import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { playNotes } from '../../audio/pluck'
import { saveSession, type PracticeSession } from '../../data/db'
import { localDate } from '../../practice/calendar'
import type { Block, Length, Routine } from '../../practice/routine'
import { CallTab } from '../ear/CallTab'
import { DegreesDrill } from '../ear/DegreesTab'
import { IntervalsTab } from '../ear/IntervalsTab'
import { SingTab } from '../ear/SingTab'
import { MetronomeTab } from '../rhythm/MetronomeTab'
import { MotionTab } from '../rhythm/MotionTab'
import { FindNote } from '../notes/FindNote'
import { TodaySolo } from '../solo/TodaySolo'
import { ClimbDrill } from '../triads/ClimbDrill'
import { Tuner } from '../tuner/Tuner'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Reflect } from './Reflect'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * A running session: a bar with the block, time left and what's next; the block's drill below it. While a
 * block runs its drill owns Space and the arrows; when time is up the drill gives way to a card Space advances.
 */
export function Session(props: {
  routine: Routine
  length: Length
  /** Date.now() at Start. */
  started: number
  /** Real seconds per routine minute (60, or a few in tests). */
  secondsPerMinute: number
  onEnd: () => void
}) {
  const { routine, length, started, secondsPerMinute, onEnd } = props
  const [i, setI] = useState(0)
  /** Seconds this block ran before the current stretch. */
  const [banked, setBanked] = useState(0)
  /** performance.now() when the current stretch began; null while paused. */
  const [since, setSince] = useState<number | null>(() => performance.now())
  const [now, setNow] = useState(() => performance.now())
  const [up, setUp] = useState(false)
  /** The last solo take's readout, shown above Next. */
  const [take, setTake] = useState('')
  const played = useRef<PracticeSession['blocks']>([])
  const saving = useRef(Promise.resolve<number | undefined>(undefined))

  const block = routine.blocks[i]!
  const next = routine.blocks[i + 1]
  const total = block.minutes * secondsPerMinute
  const left = up ? 0 : Math.max(0, Math.ceil(total - banked - (since === null ? 0 : (now - since) / 1000)))

  /** Record this block's time and save the session (saves run one after another, so the row keeps its id). */
  const finishBlock = (extra: Partial<PracticeSession> = {}) => {
    const seconds = Math.round(banked + (since === null ? 0 : (performance.now() - since) / 1000))
    if (seconds > 0) played.current = [...played.current, { id: block.id, seconds }]
    const blocks = played.current
    if (!blocks.length) return saving.current
    saving.current = saving.current
      .then((id) => saveSession({ id, date: localDate(started), started, length, blocks, ...extra }))
      .catch((e: unknown) => {
        console.warn('Could not save the session', e)
        return undefined
      })
    return saving.current
  }

  const timeUp = useEffectEvent(() => {
    void finishBlock()
    setUp(true)
    playNotes([79, 84], 0.15)
  })
  useEffect(() => {
    if (since === null || up) return
    const tick = setInterval(() => setNow(performance.now()), 250)
    // The last block (Reflect) ends with its own Finish button.
    const end = next ? setTimeout(timeUp, (total - banked) * 1000 - (performance.now() - since)) : undefined
    return () => {
      clearInterval(tick)
      clearTimeout(end)
    }
  }, [since, up, next, total, banked])

  const advance = () => {
    if (!next) return
    if (!up) void finishBlock()
    setI(i + 1)
    setBanked(0)
    setSince(performance.now())
    setNow(performance.now())
    setUp(false)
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
  useKeys(up ? { ' ': advance } : {})

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-b border-line bg-panel px-6 py-3">
        <div>
          <p className="text-lg">
            <span className="text-muted">
              Block {i + 1} of {routine.blocks.length} ·{' '}
            </span>
            <span className="font-semibold">{block.title}</span>
          </p>
          <p className="text-base text-muted">{block.goal}</p>
        </div>
        <p className="text-4xl font-semibold tabular-nums">
          <span className="sr-only">Time left </span>
          {clock(left)}
          {since === null && <span className="ml-3 text-lg font-normal text-muted">paused</span>}
        </p>
        {next && <p className="text-lg text-muted">Next: {next.title}</p>}
        <div className="ml-auto flex gap-2">
          {next && !up && (
            <button type="button" className={button} onClick={since === null ? resume : pause}>
              {since === null ? 'Resume' : 'Pause'}
            </button>
          )}
          {next && (
            <button type="button" className={button} onClick={advance}>
              Next block
            </button>
          )}
          <button type="button" className={button} onClick={() => void end()}>
            End session
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1">
        {up && next ? (
          <UpNext done={block} next={next} onStart={advance} note={block.id === 'solo' ? take : ''} />
        ) : (
          <BlockView
            key={i}
            block={block}
            routine={routine}
            onReflect={({ rating, note }) => void end({ rating, note: note || undefined })}
            onTake={setTake}
          />
        )}
      </div>
    </div>
  )
}

function BlockView(props: {
  block: Block
  routine: Routine
  onReflect: (r: { rating?: number; note: string }) => void
  onTake: (summary: string) => void
}) {
  const { block, routine } = props
  switch (block.id) {
    case 'tune':
      return <Tuner />
    case 'groove':
      return <Page title={block.title}>{routine.groove === 'motion' ? <MotionTab /> : <MetronomeTab />}</Page>
    case 'review':
      return <FindNote />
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
      return <CallTab tonic={routine.key} header={null} />
    case 'solo':
    case 'create':
      return <TodaySolo routine={routine} onTake={props.onTake} />
    case 'reflect':
      return <Reflect onFinish={props.onReflect} />
  }
}

function UpNext(props: { done: Block; next: Block; onStart: () => void; note: string }) {
  const { done, next, onStart, note } = props
  return (
    <Page title={`${done.title}: time`}>
      <section className="flex flex-col items-start gap-4 rounded-xl border border-line bg-panel p-8">
        {note && <p className="text-lg">Last take: {note}</p>}
        <p className="text-2xl">
          Next: <span className="font-semibold">{next.title}</span>, {next.minutes} min
        </p>
        <p className="text-lg text-muted">{next.goal}</p>
        <button
          type="button"
          onClick={onStart}
          className="rounded-lg bg-accent px-8 py-4 text-2xl font-semibold text-bg"
        >
          Start {next.title} (Space)
        </button>
      </section>
    </Page>
  )
}
