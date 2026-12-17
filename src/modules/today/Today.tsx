import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { startMic, useMic } from '../../audio/mic'
import { attemptContext, attemptsBetween, practicedDates, saveSession, weekNumbers } from '../../data/db'
import { pruneTakes } from '../../data/recordings'
import { formatDay, localDate, weekday } from '../../practice/calendar'
import { todayRoutine, yesterdayDrill, type History, type Routine } from '../../practice/routine'
import { Panel, Segmented, Select } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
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

/** Today: the day's routine, one goal and a big Start; then the session runs block by block. */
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
  const routine = useMemo(() => todayRoutine(today, length, history), [today, length, history])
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

  return (
    <Page title="Today">
      <p className="text-lg text-muted">
        {formatDay(today, { weekday: 'long', month: 'long', day: 'numeric' })} · This week&rsquo;s key:{' '}
        {routine.key} major
      </p>
      <section
        aria-label="Today's session"
        className="flex flex-col gap-5 rounded-xl border border-line bg-panel p-6 phone:p-4"
      >
        <div>
          <p className="text-base text-muted">Today&rsquo;s goal</p>
          <p className="text-3xl font-semibold">{routine.goal}</p>
        </div>
        <ol className="flex flex-col gap-2 phone:order-last">
          {routine.blocks.map((b) => (
            <li key={b.id} className="flex flex-wrap gap-x-4 text-lg">
              <span className="w-16 text-muted tabular-nums">{b.minutes} min</span>
              <span className="w-40 font-semibold">{b.title}</span>
              <span className="text-muted">{b.goal}</span>
            </li>
          ))}
        </ol>
        <Controls>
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
          <Select
            label="Free-play day"
            value={freeDay}
            options={FREE_DAYS}
            onChange={(v) => set({ freeDay: v })}
          />
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-lg bg-accent px-10 py-4 text-2xl font-semibold text-bg"
          >
            Start (Space or →)
          </button>
        </Controls>
      </section>
      {saved && (
        <>
          <Panel title="This week">
            <ul className="flex flex-col gap-1 text-lg">
              <li>
                Find the note:{' '}
                {saved.week.notes.found
                  ? `${saved.week.notes.found} found${saved.week.notes.medianMs === null ? '' : `, median ${(saved.week.notes.medianMs / 1000).toFixed(1)} s`}`
                  : 'nothing saved yet'}
              </li>
              <li>
                Triad drills:{' '}
                {saved.week.triads.total
                  ? `${saved.week.triads.right} of ${saved.week.triads.total} right`
                  : 'nothing saved yet'}
              </li>
            </ul>
          </Panel>
          <Calendar practiced={saved.practiced} today={today} />
        </>
      )}
    </Page>
  )
}
