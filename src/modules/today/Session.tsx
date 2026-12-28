import { Activity, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react'
import { useBlocker } from 'react-router'
import { useMic } from '../../audio/mic'
import { playNotes } from '../../audio/pluck'
import { attemptContext, onAttempt, saveAttempt, saveSession, type PracticeSession } from '../../data/db'
import { localDate } from '../../practice/calendar'
import { checkExercise, lessonExercise } from '../../practice/course'
import { withoutMic, type Block, type BlockId, type Routine } from '../../practice/routine'
import { techniqueFor, type TechniqueId } from '../../practice/vocab'
import { CapstoneRunner } from '../capstone/CapstoneRunner'
import { LessonPlayer } from '../course/LessonPlayer'
import { UnitBlock } from '../course/UnitBlock'
import { CallTab } from '../ear/CallTab'
import { DegreesDrill } from '../ear/DegreesTab'
import { IntervalsTab } from '../ear/IntervalsTab'
import { SingTab } from '../ear/SingTab'
import { usePlayer } from '../journal/player'
import { FindNoteDrill } from '../notes/FindNote'
import { ReviewBlock } from '../review/ReviewBlock'
import { BoxDrill } from '../scales/BoxDrill'
import type { TakeNote } from '../solo/SoloDrill'
import { TodayCreate, TodaySolo } from '../solo/TodaySolo'
import { ClimbDrill } from '../triads/ClimbDrill'
import { Tuner } from '../tuner/Tuner'
import { Button, IconButton } from '../../ui/Button'
import { LETTERS, Mark, Staff } from '../../ui/Engraving'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { PedalOwnsPrimary } from '../../ui/primary'
import { HintContext } from '../../ui/settings'
import { Sheet } from '../../ui/Sheet'
import { useKeys } from '../../ui/useKeys'
import { Readout, Status } from '../../ui/Verdict'
import { Confirm } from './Confirm'
import { GrooveBlock } from './GrooveBlock'
import { LickBlock, TECHNIQUE_MINUTES } from './LickBlock'
import { Reflect, type Reflection } from './Reflect'
import { useRunning, type Pedal } from './running'
import { pickUp } from './sessions'
import { useHint, useLadder } from './useAdaptive'

/** Seconds the time-up card counts down before the next block starts by itself. */
const COUNTDOWN = 5
/** Milliseconds the time-up card ignores ← and →, keys and taps alike: that press was meant for the drill. */
const DEAD = 700
/** Whether the machine slept since `wall` (Date.now(), as performance.now() may stop in sleep): a timer came late. */
const slept = (wall: number) => Date.now() - wall > 5000
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/**
 * What each foot does in a block whose drill doesn't say (CLAUDE.md, Phase 6 plan: Pedal). The other drills publish
 * their live actions with usePedal.
 */
const PEDAL: Partial<Record<BlockId, Pedal>> = {
  tune: { right: 'Tuned' },
  reflect: { left: 'Lower', right: 'Higher' },
}

/** Sends a pedal key to the drill, as the pedal would. */
const press = (key: string) => () => window.dispatchEvent(new KeyboardEvent('keydown', { key }))

/**
 * A running session: a band with the session staff, the block and its time; the block's drill below it; a pedal
 * bar saying what ← and → do. While a block runs its drill owns Space and the arrows. When time is up the drill
 * gives way to a card that grades a take still waiting for one (→ / ←), then counts down to the next block (→ or
 * Space starts it now, ← holds). The last block (Reflect) ends the session when its time is up. Pause hides the
 * drill, which silences it and cuts a take in progress short (kept to look at, never graded); → resumes. It also
 * pauses by itself when the page is hidden or the machine sleeps. Ending or leaving asks first; after a reload or a
 * closed tab, Today offers to carry on (`from`).
 */
export function Session(props: {
  routine: Routine
  /** Minutes: the routine's length (the re-entry check runs about 12). */
  length: PracticeSession['length']
  /** Date.now() at Start. */
  started: number
  /** The saved row to carry on with (without it the first finished block makes one). */
  from?: PracticeSession
  /** `check`: the re-entry check (saved as such; its Sing-match is the sung half of call and response). */
  kind?: 'check'
  guitar: PracticeSession['guitar']
  /** Real seconds per routine minute (60, or a few in tests). */
  secondsPerMinute: number
  /** The session is over; `id`: its saved row. */
  onEnd: (id: number | undefined) => void
}) {
  const { length, started, from, guitar, kind, secondsPerMinute, onEnd } = props
  const first = pickUp(props.routine.blocks, from)
  const [i, setI] = useState(first.i)
  const mic = useMic((m) => m.status)
  /** Whether the Ear block started without the mic: fixed then, so the mic never swaps a drill under way. */
  const [earMicOff, setEarMicOff] = useState<boolean | null>(null)
  // Until then a mic still starting counts as on: a session carried on in its Ear block opens on the right drill.
  const routine =
    (earMicOff ?? (mic === 'off' || mic === 'blocked')) ? withoutMic(props.routine) : props.routine
  /** Seconds this block ran before the current stretch. */
  const [banked, setBanked] = useState(first.banked)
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
  const [menu, setMenu] = useState(false)
  /** Seconds left on the time-up card's countdown; null while held or grading. */
  const [count, setCount] = useState<number | null>(null)
  const kept: Reflection = { rating: from?.rating, note: from?.note ?? '' }
  const reflection = useRef(kept)
  const played = useRef<PracticeSession['blocks']>(first.played)
  const saving = useRef(Promise.resolve(from?.id))
  const drillPedal = useRunning((s) => s.pedal)

  /** performance.now() when the time-up card appeared. */
  const upAt = useRef(0)
  useEffect(() => {
    if (up) upAt.current = performance.now()
  }, [up])
  const tooSoon = () => up && performance.now() - upAt.current < DEAD

  const block = routine.blocks[i]!
  const take = last?.block === i ? last.take : null
  const paused = since === null
  const next = routine.blocks[i + 1]
  const total = block.minutes * secondsPerMinute
  // A lesson is a minute or two of reading: it is finished, never cut off.
  const untimed = block.id === 'lesson'
  // Hint fade: the neck strips its labels as the climb and the solo lane go right. It holds through the
  // time-up card, where a take may still be graded.
  const hint = useHint(
    block.id === 'climb'
      ? routine.climb === 'boxes'
        ? 'scales-box'
        : 'triads-climb'
      : block.id === 'solo' && !routine.capstone
        ? `solo-${routine.solo.card}`
        : null,
  )
  const ranAt = (t: number) => banked + (since === null ? 0 : (t - since) / 1000)
  const ran = ranAt(now)
  const left = up ? 0 : Math.max(0, Math.ceil(total - ran))
  // The Vocabulary block opens on technique: the lick's, or the acoustic day's.
  const lick = block.id === 'vocab' && kind !== 'check' ? routine.lick : undefined
  const technique =
    lick && ran < TECHNIQUE_MINUTES * secondsPerMinute
      ? techniqueFor(lick.lick, guitar ?? 'electric', routine.level, localDate(started))
      : null

  /**
   * Save the session: the blocks played and the one it is in (`at`; without it, it has ended). Saves run one after
   * another, so the row keeps its id, and every attempt from then on points to it.
   */
  const save = (at?: string, blocks = played.current) => {
    const { rating, note } = reflection.current
    const row = { date: localDate(started), started, length, guitar, kind, blocks, at, rating }
    saving.current = saving.current.then(async (id) => {
      try {
        return (attemptContext.session = await saveSession({ ...row, id, note: note || undefined }))
      } catch (e) {
        console.warn('Could not save the session', e)
        return id
      }
    })
  }
  /** The blocks played with this one: its time up to `t`, never more than it was planned for. */
  const withBlock = (t: number) => [
    ...played.current,
    { id: block.id, seconds: Math.min(total, Math.ceil(ranAt(t))), unit: block.unit },
  ]
  /** Record this block and save the session, which goes on in block `at` (without it, it has ended). */
  const finishBlock = (at?: string) => {
    played.current = withBlock(performance.now())
    save(at)
  }

  /** The check or the new lesson this block holds: what it is saved as once answered, and whether it has been. */
  const lesson = block.id === 'lesson' ? routine.course?.lesson : undefined
  const asked = block.check
    ? checkExercise(block.unit!)
    : lesson?.kind === 'new'
      ? lessonExercise(lesson.unit)
      : null
  const [answered, setAnswered] = useState<string | null>(null)
  useEffect(() => (asked ? onAttempt((a) => a.exercise === asked && setAnswered(asked)) : undefined), [asked])
  const unanswered = asked !== null && answered !== asked
  /** Leaving a check or a lesson unanswered: saved as unsure, so the other unit has its turn before it comes back. */
  const passBy = () => {
    if (unanswered)
      saveAttempt({ exercise: asked, item: block.title, result: 'unsure', source: 'self' }).catch(
        (e: unknown) => console.warn('Could not save the attempt', e),
      )
  }

  const advance = () => {
    if (!next || tooSoon()) return
    passBy()
    if (!up) finishBlock(next.id)
    if (next.id === 'ear') setEarMicOff(mic !== 'on')
    useRunning.setState({ paused: false })
    setI(i + 1)
    setBanked(0)
    setSince(performance.now())
    setNow(performance.now())
    setUp(false)
    setCount(null)
  }
  const pause = (t = performance.now()) => {
    // Set now, before the drill hides: a take that hiding stops is cut short, not graded.
    useRunning.setState({ paused: true })
    setBanked(ranAt(t))
    setSince(null)
    // The page may not come back: keep this block's time so far (a session still in its first block has no row).
    if (played.current.length) save(block.id, withBlock(t))
  }
  const resume = () => {
    useRunning.setState({ paused: false })
    setSince(performance.now())
    setNow(performance.now())
  }
  const hold = () => {
    if (!tooSoon()) setCount(count === null ? COUNTDOWN : null)
  }
  const grade = (ok: boolean) => {
    if (!tooSoon()) take!.grade!(ok)
  }
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname,
  )
  const end = async () => {
    passBy()
    if (up) save()
    else finishBlock()
    // Save first (it starts at once), then leave if the Leave dialog is holding a way out: Leave was chosen,
    // or the session ended by itself while the dialog was open.
    if (blocker.state === 'blocked') blocker.proceed()
    onEnd(await saving.current)
  }
  const timeUp = useEffectEvent(() => {
    if (!next) return void end()
    finishBlock(next.id)
    setUp(true)
    setCount(COUNTDOWN)
    playNotes([79, 84], 0.15)
  })
  const asleep = useEffectEvent((t: number) => pause(t))
  useEffect(() => {
    if (since === null || up) return
    let last = performance.now()
    let wall = Date.now()
    const tick = setInterval(() => {
      const t = performance.now()
      const late = slept(wall)
      const over = !untimed && banked + (t - since) / 1000 >= total
      if (late || over) clearInterval(tick)
      if (late) return asleep(last)
      if (over) return timeUp()
      last = t
      wall = Date.now()
      setNow(t)
    }, 250)
    return () => clearInterval(tick)
  }, [since, up, total, banked, untimed])

  // The countdown waits while a take still needs its grade.
  const grading = up && !!take?.grade
  const ended =
    unanswered && !grading
      ? 'The check isn’t finished. It comes back another day.'
      : `That was ${block.title}.`
  const startNext = useEffectEvent(() => advance())
  useEffect(() => {
    if (count === null || grading) return
    const wall = Date.now()
    const t = setTimeout(
      () => (slept(wall) ? setCount(null) : count <= 1 ? startNext() : setCount(count - 1)),
      1000,
    )
    return () => clearTimeout(t)
  }, [count, grading])

  // Nobody practices a page they can't see: hiding it pauses the block, or holds the countdown.
  const hide = useEffectEvent(() => {
    if (!document.hidden) return
    if (!up && !paused) pause()
    else if (up && !grading) setCount(null)
  })
  useEffect(() => {
    const onChange = () => hide()
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  // While a session runs the shell hides its page links; any other way out (back, a typed URL, closing the
  // tab) asks first.
  useEffect(() => {
    useRunning.setState({ running: true })
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => {
      useRunning.setState({ running: false, paused: false })
      window.removeEventListener('beforeunload', ask)
    }
  }, [])
  // Start and each new block put the focus on the block's title, so a screen reader reads it out.
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus({ preventScroll: true }), [i])
  // On a phone the page scrolls as a whole: a new block, and the time-up card, start at their top.
  useEffect(() => {
    window.scrollTo(0, 0) // in braces: Chrome returns a promise, which React would call as the cleanup
  }, [i, up])
  // The routine's hint level, shown locked in the Neck sheet (outside this session's HintContext).
  useEffect(() => {
    useRunning.setState({ hint })
    return () => useRunning.setState({ hint: null })
  }, [hint])
  useKeys(
    !up
      ? paused
        ? { ' ': resume, ArrowRight: resume }
        : // The tuner has no keys of its own: → (Tuned) moves on to the next block.
          block.id === 'tune'
          ? { ' ': advance, ArrowRight: advance }
          : {}
      : grading
        ? { ArrowRight: () => grade(true), ArrowLeft: () => grade(false) }
        : { ' ': advance, ArrowRight: advance, ArrowLeft: hold },
  )

  // What the feet do now: the session's own cards first, then the drill (or the block's documented actions).
  // The pedal bar's → is the screen's one filled button, except in Reflect, where Finish session is.
  const pedalPrimary = block.id !== 'reflect'
  const feet: { left?: Foot; right?: Foot; primary: boolean } = up
    ? grading
      ? {
          left: {
            label: take.ask?.left ?? (block.id === 'solo' && routine.capstone ? 'Not yet' : 'Missed'),
            run: () => grade(false),
          },
          right: { label: take.ask?.right ?? 'Got it', run: () => grade(true) },
          primary: true,
        }
      : {
          left: { label: count === null ? 'Count down' : 'Hold', run: hold },
          right: { label: 'Start now', run: advance },
          primary: true,
        }
    : feetOf(drillPedal ?? PEDAL[block.id] ?? {}, pedalPrimary)
  /** A session menu choice: close the menu, then act. */
  const choose = (item: 'pause' | 'next' | 'end') => {
    setMenu(false)
    if (item === 'pause') {
      if (paused) resume()
      else pause()
    } else if (item === 'next') advance()
    else setEnding(true)
  }

  const menuButton = (className = '') => (
    <IconButton
      label="Session menu"
      aria-expanded={menu}
      onClick={() => setMenu(!menu)}
      className={className}
    >
      <Icon name="more" />
    </IconButton>
  )

  return (
    <div
      data-session
      className="flex h-full flex-col phone:block phone:pb-[var(--nav-h)] phone:[--nav-h:calc(8rem_+_env(safe-area-inset-bottom))] short:[--nav-h:3.625rem]"
    >
      <header className="band grid shrink-0 grid-cols-[minmax(0,1fr)_auto] items-end gap-x-4 gap-y-3 px-4 pb-4 phone:sticky phone:top-14 phone:z-10 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)_auto_auto] md:items-center md:gap-x-8 md:px-8 short:static short:gap-x-5 short:pb-2 max-md:short:grid-cols-[auto_minmax(0,1fr)_auto] max-md:short:items-center">
        <div className="col-span-2 min-w-0 pr-1 md:order-2 md:col-span-1 max-md:short:order-2 max-md:short:col-span-1">
          <Staff
            blocks={routine.blocks.map((b) => ({ name: b.title, minutes: b.minutes }))}
            current={i}
            progress={up ? 1 : Math.min(1, ran / total)}
          />
        </div>
        <div className="min-w-0 md:order-1 max-md:short:order-1">
          <p className="text-base text-band-muted short:hidden">
            {i + 1} of {routine.blocks.length} · {block.minutes} min
          </p>
          <h2
            ref={title}
            tabIndex={-1}
            className="mt-1 flex items-center gap-2.5 text-2xl leading-tight font-extrabold outline-none! phone:text-xl short:mt-0 short:text-lg"
          >
            <Mark filled>{LETTERS[i]}</Mark>
            <span className="min-w-0">{block.title}</span>
          </h2>
          <p className="mt-1 hidden text-base text-band-muted md:block short:hidden">
            <ChartText text={block.goal} />
          </p>
        </div>
        <div className="md:order-3 max-md:short:order-3 short:[&_p>span:first-child]:text-4xl">
          <span className="sr-only">Time left </span>
          <Readout value={clock(left)} unit={paused ? 'paused' : 'left'} />
        </div>
        {/* On a phone held upright the menu sits in the pedal bar, in thumb's reach. */}
        <span className="max-md:hidden md:order-4">{menuButton('border-band-line')}</span>
      </header>
      {menu && (
        <Sheet label="Session" onClose={() => setMenu(false)}>
          <div className="flex flex-col gap-2 p-4">
            {next && !up && (
              <Button
                size="lg"
                icon={<Icon name={paused ? 'play' : 'pause'} />}
                onClick={() => choose('pause')}
              >
                {paused ? 'Resume' : 'Pause'}
              </Button>
            )}
            {next && (
              <Button size="lg" icon={<Icon name="skip" />} onClick={() => choose('next')}>
                Next block
              </Button>
            )}
            <Button size="lg" icon={<Icon name="stop" />} onClick={() => choose('end')}>
              End session
            </Button>
          </div>
        </Sheet>
      )}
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
          onLeave={() => void end()}
        />
      )}
      {/* The time-up card in words, said once: its countdown would speak every second. */}
      <Status className="sr-only">
        {up &&
          next &&
          `Time. ${ended} ${take ? `Last take: ${music(take.summary)} ` : ''}` +
            (grading
              ? (take.ask?.question ?? 'Waiting for your grade.')
              : `${count === null ? 'Held.' : `In ${COUNTDOWN} seconds:`} ${next.title}, ${next.minutes} ${next.minutes === 1 ? 'minute' : 'minutes'}.`)}
      </Status>
      <div className="min-h-0 flex-1">
        {up && next ? (
          <UpNext
            ended={ended}
            title={block.title}
            next={next}
            letter={LETTERS[i + 1]!}
            take={take}
            count={count}
          />
        ) : (
          <>
            {paused && (
              <Page title={`${block.title}: paused`}>
                <section className="flex flex-col items-start gap-4">
                  <p className="text-display font-extrabold">Paused</p>
                  <p className="text-lg text-muted">
                    The drill is silent and not listening until you resume.
                  </p>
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
                <PedalOwnsPrimary value={pedalPrimary}>
                  <BlockView
                    key={i}
                    block={block}
                    routine={routine}
                    check={kind === 'check'}
                    technique={technique}
                    onDone={advance}
                    onReflect={() => void end()}
                    onReflectChange={(r) => {
                      reflection.current = r
                      save(block.id)
                    }}
                    reflection={kept}
                    onTake={(t) => setLast({ block: i, take: t })}
                  />
                </PedalOwnsPrimary>
              </HintContext>
            </Activity>
          </>
        )}
      </div>
      <PedalBar
        {...(paused ? { primary: false } : feet)}
        // While the technique runs, the bar names the lick that follows it in this block.
        {...(technique && lick && !up
          ? {
              then: true,
              next: { ...block, title: `“${lick.lick.title}”`, minutes: block.minutes - TECHNIQUE_MINUTES },
              letter: LETTERS[i],
            }
          : { next, letter: LETTERS[i + 1] })}
      >
        <span className="md:hidden">{menuButton()}</span>
      </PedalBar>
    </div>
  )
}

interface Foot {
  label: string
  run: () => void
}

const feetOf = (p: Pedal, primary: boolean) => ({
  left: p.left ? { label: p.left, run: press('ArrowLeft') } : undefined,
  right: p.right ? { label: p.right, run: press('ArrowRight') } : undefined,
  primary,
})

/** The bottom bar: what's next, and what each foot of the pedal does right now (tap them too). */
function PedalBar(props: {
  left?: Foot
  right?: Foot
  primary: boolean
  next?: Block
  letter?: string
  /** `next` is the rest of this block, not the next block. */
  then?: boolean
  /** The session menu, beside "Next" on a phone. */
  children: ReactNode
}) {
  const { left, right, next } = props
  return (
    <footer
      aria-label="Pedal"
      className="shrink-0 border-t border-line bg-bg px-4 pt-2 pb-3 phone:fixed phone:inset-x-0 phone:bottom-0 phone:z-20 phone:pb-[calc(0.75rem+env(safe-area-inset-bottom))] md:flex md:items-center md:gap-6 md:px-8 md:py-3 short:flex short:items-center short:gap-4 short:py-1.5"
    >
      <div className="mb-1.5 flex min-h-11 min-w-0 items-center gap-2 text-base text-muted md:mr-auto md:mb-0 short:mr-auto short:mb-0">
        {next ? (
          <>
            {props.then ? 'Then' : 'Next'}
            <Mark size="sm">{props.letter}</Mark>
            <span className="truncate font-semibold text-ink">{next.title}</span>
            <span className="shrink-0">· {next.minutes} min</span>
          </>
        ) : (
          'Last block: the session ends when its time is up.'
        )}
        <span className="ml-auto">{props.children}</span>
      </div>
      {(left || right) && (
        <div className="grid grid-cols-2 gap-2.5 md:flex short:flex">
          {left ? (
            <Button size="lg" kbd="ArrowLeft" className="short:min-h-11" onClick={left.run}>
              {left.label}
            </Button>
          ) : (
            <span />
          )}
          {right && (
            <Button
              variant={props.primary ? 'primary' : 'secondary'}
              size="lg"
              kbd="ArrowRight"
              className="short:min-h-11"
              onClick={right.run}
            >
              {right.label}
            </Button>
          )}
        </div>
      )}
    </footer>
  )
}

function BlockView(props: {
  block: Block
  routine: Routine
  check: boolean
  /** The Vocabulary block's technique while its minutes run. */
  technique: TechniqueId | null
  /** The block has nothing left before its time is up: go on. */
  onDone: () => void
  onReflect: () => void
  onReflectChange: (r: Reflection) => void
  /** What a session carried on had already entered. */
  reflection: Reflection
  onTake: (t: TakeNote) => void
}) {
  const { block, routine } = props
  if (block.unit)
    return (
      <UnitBlock
        unit={block.unit}
        check={!!block.check}
        tonic={routine.key}
        day={routine.day}
        onTake={props.onTake}
        onDone={props.onDone}
      />
    )
  switch (block.id) {
    case 'tune':
      return <Tuner />
    case 'lesson':
      return <LessonPlayer {...routine.course!.lesson!} onDone={props.onDone} />
    case 'groove':
      return <GrooveBlock drill={routine.groove} />
    case 'notes':
      return <FindNoteDrill />
    case 'review':
      return (
        <ReviewBlock
          tonic={routine.key}
          decks={routine.decks}
          licks={routine.learned}
          onDone={props.onDone}
        />
      )
    case 'climb':
      return routine.climb === 'boxes' ? (
        <BoxDrill tonic={routine.key} box={routine.box} header={null} />
      ) : (
        <ClimbDrill
          header={null}
          initialKey={routine.key}
          initialSet={routine.set}
          initialInversion={routine.inversion}
        />
      )
    case 'box':
      return <BoxDrill tonic={routine.key} box={routine.box} header={null} />
    case 'ear':
      return routine.ear === 'degrees' ? (
        <DegreesDrill tonic={routine.key} set={routine.earSet} title="Drone degrees" />
      ) : routine.ear === 'intervals' ? (
        <IntervalsTab header={null} />
      ) : routine.ear === 'call' ? (
        <Vocab tonic={routine.key} sungOnly={props.check} />
      ) : (
        <SingTab keyOf={{ tonic: routine.key, mode: 'major' }} header={null} />
      )
    case 'vocab':
      // The re-entry check's Vocabulary block is its Sing-match.
      return routine.lick && !props.check ? (
        <LickBlock {...routine.lick} tonic={routine.key} technique={props.technique} />
      ) : (
        <Vocab tonic={routine.key} sungOnly={props.check} />
      )
    case 'solo':
      // Capstone day: the Application block is the level's capstone.
      return routine.capstone ? (
        <CapstoneRunner capstone={routine.capstone} onTake={props.onTake} auto />
      ) : (
        <TodaySolo routine={routine} onTake={props.onTake} />
      )
    case 'create':
      return <TodayCreate routine={routine} onTake={props.onTake} />
    case 'reflect':
      return (
        <Reflect initial={props.reflection} onFinish={props.onReflect} onChange={props.onReflectChange} />
      )
  }
}

/** Call and response on the tempo ladder, started by itself; the check's Sing-match is its sung half only. */
function Vocab({ tonic, sungOnly }: { tonic: string; sungOnly: boolean }) {
  const [bpm, set] = useLadder('ear-call-', 100)
  return bpm === null ? null : (
    <CallTab tonic={tonic} header={null} tempo={{ bpm, set }} sungOnly={sungOnly} />
  )
}

/** A capstone take on the time-up card, to hear before grading it (the pedal bar's → stays the one filled button). */
function ListenBack({ saved }: { saved: Promise<number | undefined> }) {
  const player = usePlayer()
  const [id, setId] = useState<number>()
  useEffect(() => {
    let live = true
    void saved.then((x) => live && setId(x))
    return () => void (live = false)
  }, [saved])
  const on = id !== undefined && player.playing === id
  return (
    <Button
      icon={<Icon name={on ? 'stop' : 'play'} />}
      disabled={id === undefined}
      onClick={() => id !== undefined && player.toggle(id)}
    >
      {on ? 'Stop playback' : 'Listen back'}
    </Button>
  )
}

/** The time-up card: a take still to grade, then the countdown to the next block. The pedal bar acts. */
function UpNext(props: {
  /** How the block that ran ended, in words. */
  ended: string
  title: string
  next: Block
  letter: string
  take: TakeNote | null
  count: number | null
}) {
  const { next, letter, take, count } = props
  return (
    <Page title={`${props.title}: time`}>
      <section className="flex flex-col items-start gap-5">
        <p className="text-xl font-extrabold">
          Time. <ChartText text={props.ended} />
        </p>
        {take && <p className="text-lg">Last take: {music(take.summary)}</p>}
        {take?.grade && take.saved && <ListenBack saved={take.saved} />}
        {take?.grade ? (
          <div role="group" aria-label="Grade the last take" className="flex flex-col gap-2">
            <p className="text-3xl font-extrabold">{take.ask?.question ?? 'How did it go?'}</p>
            <p className="text-lg text-muted">Waiting for your grade: the next block counts down after it.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <p className="text-base font-semibold text-muted">{count === null ? 'Held' : 'Next block in'}</p>
            <Readout value={count ?? '–'} unit={count === null ? undefined : 's'} size="xl" />
            <p className="mt-2 flex items-center gap-2.5 text-2xl font-extrabold">
              <Mark>{letter}</Mark>
              {next.title}
              <span className="text-lg font-normal text-muted">· {next.minutes} min</span>
            </p>
            <p className="text-lg text-muted">
              <ChartText text={next.goal} />
            </p>
          </div>
        )}
      </section>
    </Page>
  )
}
