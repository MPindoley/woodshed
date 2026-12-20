import { Fragment, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { startMic, useMic } from '../../audio/mic'
import { attemptContext, attemptsBetween, practicedDates, saveSession, weekNumbers } from '../../data/db'
import { pruneTakes } from '../../data/recordings'
import { addDays, formatDay, localDate, weekday } from '../../practice/calendar'
import { todayRoutine, yesterdayDrill, type History, type Routine } from '../../practice/routine'
import { Button } from '../../ui/Button'
import { LETTERS, Mark, Staff } from '../../ui/Engraving'
import { Disclosure } from '../../ui/Disclosure'
import { Panel, Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { Calendar } from './Calendar'
import { FreePlay } from './FreePlay'
import { Session } from './Session'

const DAY = 24 * 3600 * 1000
const FREE_DAYS = [
  [-1, 'None'],
  ...['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
    (d, i) => [i, d] as const,
  ),
] as const

interface Saved {
  practiced: Set<string>
  week: Awaited<ReturnType<typeof weekNumbers>>
}

/** Today: the day's goal and routine and one Start; then the session runs block by block. */
export function Today() {
  const length = useSettings((s) => s.sessionMinutes)
  const guitar = useSettings((s) => s.guitar)
  const inputId = useSettings((s) => s.inputId)
  const set = useSettings((s) => s.set)
  const [params] = useSearchParams()
  // shortcut: ?fast runs each routine minute in 3 s, for end-to-end tests only; drop it once tests fake the clock.
  const secondsPerMinute = params.has('fast') ? 3 : 60
  const [today] = useState(() => localDate(Date.now()))
  const [history, setHistory] = useState<History>({})
  const stage = useSettings((s) => s.stage) ?? 2
  const focus = useSettings((s) => s.focus)
  // The focus set for this week (its Monday) leans the routine toward one drill.
  const lean = focus?.week === addDays(today, -weekday(today)) ? focus.lean : undefined
  const routine = useMemo(
    () => todayRoutine(today, length, history, { stage, lean }),
    [today, length, history, stage, lean],
  )
  const freeDay = useSettings((s) => s.freeDay)
  const [anyway, setAnyway] = useState(false)
  const [run, setRun] = useState<{ started: number; routine: Routine; id: number | undefined } | null>(null)
  const [saved, setSaved] = useState<Saved | null>(null)
  const [reads, setReads] = useState(0)
  useEffect(() => {
    let live = true
    void Promise.all([practicedDates(Date.now() - 90 * DAY), weekNumbers()]).then(([practiced, week]) => {
      if (live) setSaved({ practiced, week })
    })
    void pruneTakes().catch(() => {}) // old unstarred takes; nothing to do without IndexedDB
    // Yesterday's ear and groove drills: a failing one comes round again.
    const midnight = new Date().setHours(0, 0, 0, 0)
    void attemptsBetween(midnight - DAY, midnight).then((a) => {
      if (live) setHistory({ groove: yesterdayDrill(a, 'groove'), ear: yesterdayDrill(a, 'ear') })
    })
    return () => {
      live = false
    }
  }, [reads])

  const start = async () => {
    if (run) return
    if (useMic.getState().status !== 'on') void startMic(inputId || undefined)
    const started = Date.now()
    // The row exists from Start, so every attempt can point to its session.
    const id = await saveSession({ date: localDate(started), started, length, guitar, blocks: [] }).catch(
      () => undefined,
    )
    attemptContext.session = id
    setRun({ started, routine, id })
  }
  const free = !run && !anyway && weekday(today) === freeDay
  useKeys(run || free ? {} : { ' ': () => void start(), ArrowRight: () => void start() })

  if (free) return <FreePlay onRoutine={() => setAnyway(true)} />
  if (run)
    return (
      <Session
        {...run}
        length={length}
        guitar={guitar}
        secondsPerMinute={secondsPerMinute}
        onEnd={() => {
          delete attemptContext.session
          setRun(null)
          setReads((n) => n + 1)
        }}
      />
    )

  const { notes, triads } = saved?.week ?? {}
  return (
    <Page title="Today">
      <section aria-label="Today's session" className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Goal text={routine.goal} />
          <p className="text-base text-muted">
            {formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })} · Key of the week{' '}
            <span className="font-extrabold text-ink">{music(routine.key)} major</span>
          </p>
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
        </div>
      </section>
      {/* On a phone Start stays in reach at the bottom while the page scrolls. */}
      <div className="phone:sticky phone:bottom-[var(--nav-h)] phone:z-10 phone:order-last phone:-mx-4 phone:-mb-4 phone:border-t phone:border-line phone:bg-bg phone:px-4 phone:py-3">
        <Button
          variant="primary"
          size="lg"
          kbd="ArrowRight"
          className="min-w-48 phone:w-full"
          onClick={() => void start()}
        >
          Start
        </Button>
      </div>
      {saved && (
        <>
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
          label="Free-play day"
          value={freeDay}
          options={FREE_DAYS}
          onChange={(v) => set({ freeDay: v })}
        />
        <p className="text-base text-muted">One day a week the band and the recorder replace the routine.</p>
      </Disclosure>
    </Page>
  )
}

/** The day's goal, its chart (1 5 6- 4) drawn as Nashville numbers and kept on one line. */
function Goal({ text }: { text: string }) {
  const [before, chart, after] = text.split(/((?:[1-7]-? )+[1-7]-?)/)
  return (
    <p className="max-w-3xl text-3xl leading-tight font-extrabold md:text-4xl">
      {music(before!)}
      {chart && (
        <span className="whitespace-nowrap">
          {chart.split(' ').map((n, i) => (
            <Fragment key={i}>
              {i > 0 && ' '}
              <NumberLabel label={n} />
            </Fragment>
          ))}
        </span>
      )}
      {after && music(after)}
    </p>
  )
}
