import { useCallback, useEffect, useMemo, useRef, useState, type Ref } from 'react'
import { useSearchParams } from 'react-router'
import { startMic, useMic } from '../../audio/mic'
import {
  attemptContext,
  attemptsBetween,
  db,
  practicedDates,
  weekNumbers,
  type Attempt,
  type OwnLick,
  type PracticeSession,
} from '../../data/db'
import { pruneTakes } from '../../data/recordings'
import { addDays, dayNumber, doneLine, formatDay, localDate, weekday } from '../../practice/calendar'
import type { UnitId } from '../../practice/course'
import { levelOf, openLevel, LEVELS } from '../../practice/curriculum'
import { reentryRoutine } from '../../practice/reentry'
import { todayRoutine, yesterdayDrill, type Length, type Routine } from '../../practice/routine'
import { weekReview } from '../../practice/weekly'
import { CapstoneRunner } from '../capstone/CapstoneRunner'
import { useHarmony } from '../harmony/store'
import { FocusLine } from '../journal/FocusLine'
import { WeekReview } from '../journal/WeekReview'
import { Button } from '../../ui/Button'
import { LETTERS, Mark, Staff } from '../../ui/Engraving'
import { Disclosure } from '../../ui/Disclosure'
import { Panel, Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { NotSaving } from '../../ui/NotSaving'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { withCapstone } from './capstoneDay'
import { Calendar } from './Calendar'
import { CarryOn } from './CarryOn'
import { CheckResult } from './CheckResult'
import { courseLine } from './courseLine'
import { FreePlay } from './FreePlay'
import { Session } from './Session'
import { unfinished } from './sessions'
import { FirstRun, LevelPanel, NextLevel, PageLink } from './LevelPanel'

const DAY = 24 * 3600 * 1000
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const DAYS = WEEKDAYS.map((d, i) => [i, d] as const)
const FREE_DAYS = [[-1, 'None'], ...DAYS] as const
/** How far back the skill map looks (every capstone try, lick step, lesson and check is loaded too). */
const RECENT = 8 * 7 * DAY

// shortcut: older capstone tries and lick steps by their exercise; a capstone pass opens a level and a lick stays
// learned however long ago it was.
const before = (prefix: string, since: number) =>
  db.attempts
    .where('[exercise+time]')
    .between([prefix, 0], [`${prefix}\uffff`, since])
    .filter((a) => a.time < since)
    .toArray()

interface Saved {
  practiced: Set<string>
  /** Unset when the practice data couldn't be read. */
  week?: Awaited<ReturnType<typeof weekNumbers>>
  /**
   * The last 8 weeks' attempts, and every capstone try, lick step, lesson and check: the skill map, the weekly review,
   * the open level, the course and the lick of the day.
   */
  attempts: Attempt[]
  /** Matt's own licks (level 8 draws them; learned ones are reviewed). */
  own: OwnLick[]
  /** Sessions from last week's Monday on: the weekly review, and whether this week has started. */
  sessions: PracticeSession[]
  /** Every day with a session, oldest first: the rotations step by them. */
  played: string[]
}

interface Run {
  started: number
  routine: Routine
  /** Minutes planned. */
  length: number
  kind?: 'check'
  /** The unfinished session it carries on. */
  from?: PracticeSession
}

/**
 * Today: the day's goal and routine and one Start; then the session runs block by block. First run (no level yet)
 * offers the 12-minute re-entry check or a level picked by hand; the check ends on a card that places a level. The
 * home also names the session's course part (and offers to set aside a unit open for three weeks), and carries the
 * level panel, a next-level offer when a capstone opens one, and on a new week last week's review with this week's
 * focus. A session cut off today (a reload, a closed tab) can be carried on, before any of it.
 */
export function Today() {
  const length = useSettings((s) => s.sessionMinutes)
  const guitar = useSettings((s) => s.guitar)
  const inputId = useSettings((s) => s.inputId)
  const calibrated = useSettings((s) => s.latencyMs !== null)
  const set = useSettings((s) => s.set)
  const [params] = useSearchParams()
  // shortcut: ?fast runs each routine minute in 3 s, for end-to-end tests only; drop it once tests fake the clock.
  const secondsPerMinute = params.has('fast') ? 3 : 60
  /** The day the plan is for: read again when the page comes back, at Start and after a run. */
  const [today, setToday] = useState(() => localDate(Date.now()))
  const picked = useSettings((s) => s.level)
  const level = picked ?? 1
  const levelSince = useSettings((s) => s.levelSince)
  const placed = useSettings((s) => s.placed)
  const declined = useSettings((s) => s.declined)
  const capstoneDay = useSettings((s) => s.capstoneDay)
  const later = useSettings((s) => s.later)
  const focus = useSettings((s) => s.focus)
  const monday = addDays(today, -weekday(today))
  const freeDay = useSettings((s) => s.freeDay)
  /** The routine or free play, chosen by hand on a free-play day. */
  const [choice, setChoice] = useState<{ date: string; free: boolean } | null>(null)
  const [run, setRun] = useState<Run | null>(null)
  /** The check just ended: its result card places a level. */
  const [result, setResult] = useState<{ id: number | undefined; started: number } | null>(null)
  /** Trying the level's capstone now, outside a session. */
  const [trying, setTrying] = useState(false)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [reads, setReads] = useState(0)
  const attempts = useMemo(() => saved?.attempts ?? [], [saved])
  /** Level 8 solos over the Harmony Lab chart. */
  const chart = useHarmony((h) => h.text)
  /** A day's session, from what is saved so far (or was, at `until`). */
  const plan = useCallback(
    (date: string, minutes: Length, until = Infinity) => {
      // Yesterday's ear drill: a failing one comes round again.
      const yesterday = attempts.filter((a) => localDate(a.time) === addDays(date, -1))
      return withCapstone(
        todayRoutine(
          date,
          minutes,
          { ear: yesterdayDrill(yesterday) },
          {
            level,
            levelSince,
            // The focus set for the week (its Monday) leans the routine toward one drill.
            lean: focus?.week === addDays(date, -weekday(date)) ? focus.lean : undefined,
            attempts: attempts.filter((a) => a.time < until),
            capstoneDay,
            lastPlayed: [...(saved?.practiced ?? [])]
              .filter((d) => d < date)
              .sort()
              .at(-1),
            own: saved?.own,
            chart,
            later,
            turn: saved?.played.filter((d) => d < date).length,
          },
        ),
      )
    },
    [level, levelSince, focus, attempts, capstoneDay, saved, chart, later],
  )
  const routine = useMemo(() => plan(today, length), [plan, today, length])
  /** Today's session that was cut off, with the routine it had at Start. */
  const cut = useMemo(() => {
    const from = saved && unfinished(saved.sessions, today)
    if (!from) return null
    const routine = from.kind ? reentryRoutine(today) : plan(today, from.length as Length, from.started)
    // The plan has changed under it (another level, an update): there is no such block to go back to.
    return routine.blocks.some((b) => b.id === from.at) ? { from, routine } : null
  }, [saved, today, plan])
  useEffect(() => {
    let live = true
    const since = Date.now() - RECENT
    void Promise.all([
      practicedDates(Date.now() - 90 * DAY),
      weekNumbers(),
      attemptsBetween(since, Infinity),
      before('capstone-', since),
      before('lick-', since),
      before('lesson-', since),
      before('check-', since),
      db.sessions.where('date').aboveOrEqual(addDays(monday, -7)).toArray(),
      db.sessions.orderBy('date').uniqueKeys(),
      db.licks.toArray(),
    ]).then(
      ([practiced, week, recent, capstones, licks, lessons, checks, sessions, played, own]) => {
        const attempts = [...capstones, ...licks, ...lessons, ...checks, ...recent]
        if (live) setSaved({ practiced, week, attempts, sessions, played: played as string[], own })
      },
      (e: unknown) => {
        console.warn('Could not read the practice data', e)
        if (live) setSaved({ practiced: new Set(), attempts: [], sessions: [], played: [], own: [] })
      },
    )
    void pruneTakes().catch(() => {}) // old unstarred takes; nothing to do without IndexedDB
    return () => {
      live = false
    }
  }, [reads, monday])

  // A page left open overnight takes the new day when it comes back, but never under a run or its result.
  const busy = !!run || !!result || trying
  useEffect(() => {
    if (busy) return
    const wake = () => document.visibilityState === 'visible' && setToday(localDate(Date.now()))
    document.addEventListener('visibilitychange', wake)
    return () => document.removeEventListener('visibilitychange', wake)
  }, [busy])

  // Attempts and takes point to the session until it is gone (its drills save as they unmount, after onEnd).
  useEffect(() => {
    if (!run) delete attemptContext.session
  }, [run])

  /**
   * A free-play day opens on free play. Not on the day a level begins: a first run gets the check, then the routine,
   * with free play a button away.
   */
  const isFree = (date: string) =>
    picked !== null &&
    weekday(date) === freeDay &&
    (choice?.date === date ? choice.free : levelSince !== date)

  /** Start a session (the day's routine, or the re-entry check), or carry one on. */
  const begin = (routine: Routine, kind?: 'check', from?: PracticeSession) => {
    if (useMic.getState().status !== 'on') void startMic(inputId || undefined)
    const minutes = kind ? routine.blocks.reduce((t, b) => t + b.minutes, 0) : length
    attemptContext.session = from?.id
    setRun({ started: from?.started ?? Date.now(), routine, length: from?.length ?? minutes, kind, from })
  }
  const start = () => {
    // Left on screen past midnight, Start is the new day's: its session, or its free play.
    const date = localDate(Date.now())
    setToday(date)
    if (date === today || !isFree(date)) begin(plan(date, length))
  }
  const check = () => begin(reentryRoutine(localDate(Date.now())), 'check')
  const carryOn = () => cut && begin(cut.routine, cut.from.kind, cut.from)
  const fresh = picked === null ? check : start
  /** Read the day and the practice data again; until it is in, nothing old is offered. */
  const reload = () => {
    setToday(localDate(Date.now()))
    setSaved(null)
    setReads((n) => n + 1)
  }

  // Trying the capstone, its way back and the offer's answer take away the focused button: focus that would fall to
  // the page goes to the new view's heading. Kept on the page when nothing had it (the keys and the pedal).
  const refocus = useRef(false)
  const heading = useRef<HTMLParagraphElement>(null)
  const keepFocus = () => (refocus.current = document.activeElement !== document.body)
  useEffect(() => {
    if (!refocus.current) return
    refocus.current = false
    if (document.activeElement === document.body) heading.current?.focus()
  })
  const tryCapstone = (on: boolean) => {
    keepFocus()
    setTrying(on)
  }

  const open = openLevel(placed, attempts)
  const offer = saved && !cut && picked !== null && open > picked && open !== declined ? open : null
  const moveUp = () => {
    if (!offer) return
    keepFocus()
    set({ level: offer })
  }
  const notYet = () => {
    if (!offer) return
    keepFocus()
    set({ declined: offer })
  }
  // Not while a cut session waits: setting a unit aside would change the session it carries on.
  const stuck = !cut && routine.course?.units.find((u) => u.unit.id === routine.course?.stuck)
  const setAside = (id: UnitId) => {
    keepFocus()
    set({ later: [...later, id] })
  }
  const review = useMemo(
    () => saved && weekReview(saved.attempts, saved.sessions, addDays(monday, -7)),
    [saved, monday],
  )
  // Last week's review greets a new week until a session starts or the focus is set.
  const newWeek =
    !!review && review.days > 0 && focus?.week !== monday && !saved!.sessions.some((s) => s.date >= monday)

  // A session to carry on comes before the day's free play, unless free play was chosen by hand.
  const free = !run && isFree(today) && (!cut || choice?.date === today)
  const away = busy || free
  // Start waits for the saved data: without it a passed capstone looks due and the next-level offer is missing.
  const ready = !!saved
  useKeys(
    away
      ? {}
      : cut
        ? { ' ': carryOn, ArrowRight: carryOn, ArrowLeft: fresh }
        : offer
          ? { ArrowRight: moveUp, ArrowLeft: notYet }
          : picked === null
            ? { ' ': check, ArrowRight: check }
            : ready
              ? { ' ': start, ArrowRight: start }
              : {},
  )

  if (free) return <FreePlay onRoutine={() => setChoice({ date: today, free: false })} />
  if (run)
    return (
      <Session
        {...run}
        guitar={guitar}
        secondsPerMinute={secondsPerMinute}
        onEnd={(id) => {
          if (run.kind === 'check') setResult({ id, started: run.started })
          setRun(null)
          reload()
        }}
      />
    )
  if (result)
    return (
      <CheckResult
        {...result}
        onDone={() => {
          setResult(null)
          reload()
        }}
      />
    )
  const { capstone } = levelOf(level)
  if (trying && capstone)
    return (
      <CapstoneRunner
        capstone={capstone}
        header={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line pb-4">
            <p ref={heading} tabIndex={-1} className="text-lg">
              <span className="font-extrabold">Level {level} capstone.</span> Outside the session: a pass
              still opens the next level.
            </p>
            <Button
              onClick={() => {
                tryCapstone(false)
                reload()
              }}
            >
              Back to Today
            </Button>
          </div>
        }
      />
    )
  const offerCut = cut && (
    <CarryOn from={cut.from} blocks={cut.routine.blocks} onCarryOn={carryOn} onFresh={fresh} />
  )
  if (picked === null) return offerCut ? <Page title="Today">{offerCut}</Page> : <FirstRun onCheck={check} />

  const { notes, triads } = saved?.week ?? {}
  const done = saved && !cut && doneLine(saved.sessions, today)
  const line = saved && courseLine(routine)
  return (
    <Page title="Today">
      <NotSaving />
      {offer && (
        <NextLevel
          open={offer}
          passed={openLevel(null, attempts) >= offer}
          onMove={moveUp}
          onDecline={notYet}
        />
      )}
      {weekday(today) === freeDay && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line pb-4">
          <p className="text-lg">
            <span className="font-extrabold">{WEEKDAYS[freeDay]} is your free-play day.</span> The routine is
            here if you want it.
          </p>
          <Button onClick={() => setChoice({ date: today, free: true })}>Free play</Button>
        </div>
      )}
      <section aria-label="Today's session" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          {/* Until the saved data is in, every day would read as the first lesson. */}
          <Goal text={done || (ready ? routine.goal : 'Reading your practice…')} ref={heading} />
          <p className="text-base text-muted">
            {formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })} · Key of the week{' '}
            <span className="font-extrabold text-ink">{music(routine.key)} major</span>
          </p>
          {line && (
            <div className="flex flex-wrap items-center gap-x-5">
              <p className="text-base">
                <ChartText text={line} />
              </p>
              <PageLink to="/course">See the course</PageLink>
            </div>
          )}
          {stuck && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <p className="max-w-2xl text-base text-muted">
                {stuck.unit.id} has been open for{' '}
                {Math.floor((dayNumber(today) - dayNumber(stuck.since!)) / 7)} weeks. Set aside, it lets the
                next units open, and it comes back at the end of the level.
              </p>
              <Button onClick={() => setAside(stuck.unit.id)}>Set it aside</Button>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Segmented
            label="Length"
            value={length}
            options={[
              [20, '20 min'],
              [40, '40 min'],
              [60, '60 min'],
            ]}
            onChange={(v) => set({ sessionMinutes: v })}
          />
          <Segmented
            label="Guitar"
            value={guitar}
            options={[
              ['electric', 'Electric'],
              ['acoustic', 'Acoustic'],
            ]}
            onChange={(v) => set({ guitar: v })}
          />
        </div>
        <div className="flex flex-col gap-4">
          <Staff blocks={routine.blocks.map((b) => ({ name: b.title, minutes: b.minutes }))} current={-1} />
          <ol className="grid gap-x-8 gap-y-1.5 sm:grid-cols-2 lg:grid-cols-3">
            {routine.blocks.map((b, i) => (
              <li key={b.id} className="flex items-center gap-2.5 text-base">
                <Mark size="sm">{LETTERS[i]}</Mark>
                <span className="font-semibold">{b.title}</span>
                <span className="text-muted">{b.minutes} min</span>
              </li>
            ))}
          </ol>
          {routine.again && <p className="text-base text-muted">{routine.again}</p>}
          {!calibrated && (
            <p className="text-base text-muted">
              Groove reps can&rsquo;t be scored until latency is calibrated.{' '}
              <PageLink to="/rhythm?tab=calibrate">Calibrate</PageLink>
            </p>
          )}
        </div>
      </section>
      {/* On a phone Start stays in reach at the bottom while the page scrolls. */}
      <div className="phone:sticky phone:bottom-[var(--nav-h)] phone:z-10 phone:order-last phone:-mx-4 phone:-mb-4 phone:border-t phone:border-line phone:bg-bg phone:px-4 phone:py-3">
        {/* A plain button while the next-level offer holds the pedal, and once today's session is done. */}
        {offerCut || (
          <Button
            variant={offer || done ? 'secondary' : 'primary'}
            size="lg"
            kbd={offer ? undefined : 'ArrowRight'}
            className="min-w-48 phone:w-full"
            disabled={!ready}
            onClick={start}
          >
            {done ? 'Play again' : 'Start'}
          </Button>
        )}
      </div>
      {newWeek && (
        <Panel title="Last week">
          <WeekReview review={review} />
          <FocusLine monday={monday} suggested={review.suggested} />
        </Panel>
      )}
      {saved && (
        <>
          <LevelPanel
            level={level}
            attempts={attempts}
            monday={monday}
            suggested={review?.suggested}
            focus={!newWeek}
            course={routine.course}
            due={!!routine.capstone}
            day={WEEKDAYS[capstoneDay]!}
            onTry={() => tryCapstone(true)}
            onCheck={check}
          />
          <Calendar practiced={saved.practiced} today={today} />
          <Panel title="This week">
            <ul className="flex flex-col gap-1 text-lg">
              <li>
                Find the note:{' '}
                {notes?.found
                  ? `${notes.found} found${notes.medianMs === null ? '' : `, median ${(notes.medianMs / 1000).toFixed(1)} s`}`
                  : 'nothing saved yet'}
              </li>
              <li>
                Triad drills:{' '}
                {triads?.total ? `${triads.right} of ${triads.total} right` : 'nothing saved yet'}
              </li>
            </ul>
          </Panel>
        </>
      )}
      <Disclosure label="Practice settings">
        <Select
          label="Level"
          value={level}
          options={LEVELS.map((s) => [s.id, `${s.id}: ${s.name}`] as const)}
          onChange={(v) => set({ level: v })}
        />
        <Select
          label="Free-play day"
          value={freeDay}
          options={FREE_DAYS}
          onChange={(v) => set({ freeDay: v })}
        />
        <p className="text-base text-muted">One day a week the band and the recorder replace the routine.</p>
        <Select
          label="Capstone day"
          value={capstoneDay}
          options={DAYS}
          onChange={(v) => set({ capstoneDay: v })}
        />
        <p className="text-base text-muted">
          Once the level&rsquo;s units are passed or set aside, its capstone takes the Solo block&rsquo;s
          place from this day to the end of the week, once a week until it passes. A new level&rsquo;s first
          one waits at least 3 days.
        </p>
      </Disclosure>
    </Page>
  )
}

/** The day's goal, its chart drawn as Nashville numbers. */
function Goal({ text, ref }: { text: string; ref: Ref<HTMLParagraphElement> }) {
  return (
    <p
      ref={ref}
      tabIndex={-1}
      className="max-w-3xl text-3xl leading-tight font-extrabold text-balance md:text-4xl"
    >
      <ChartText text={text} />
    </p>
  )
}
