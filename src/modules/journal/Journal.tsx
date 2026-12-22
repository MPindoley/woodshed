import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { db, type Attempt, type PracticeSession, type TakeRecording } from '../../data/db'
import { starTake } from '../../data/recordings'
import { addDays, formatDay, localDate } from '../../practice/calendar'
import { weekReview } from '../../practice/weekly'
import { Button } from '../../ui/Button'
import { Panel, Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useTab } from '../../ui/useTab'
import { FocusLine } from './FocusLine'
import { journalWeeks, mondayOf } from './journal'
import { SessionEntry } from './SessionEntry'
import { KEEP_RULE, usePlayer } from './player'
import { TakesView } from './Takes'
import { WeekReview } from './WeekReview'

interface Data {
  sessions: PracticeSession[]
  attempts: Attempt[]
  takes: TakeRecording[]
}

const TABS = [
  ['sessions', 'Sessions'],
  ['takes', 'Takes'],
] as const
/** Weeks shown at first, and added by each "Show earlier weeks". */
const WEEKS = 4

const short = (date: string) => formatDay(date, { day: 'numeric', month: 'short' })

/** A Map of rows by session id. */
function bySession<T extends { session?: number }>(rows: T[]) {
  const out = new Map<number, T[]>()
  for (const r of rows) if (r.session !== undefined) out.set(r.session, [...(out.get(r.session) ?? []), r])
  return out
}

/**
 * The journal: every session by week, newest first, each week opening with its review (this week's with its
 * focus); open a session for its blocks, what they saved, the reflection and its takes. The Takes view lists every
 * saved take by drill.
 */
export function Journal() {
  const [data, setData] = useState<Data | null>(null)
  const [tab, setTab] = useTab(TABS)
  const [shown, setShown] = useState(WEEKS)
  const player = usePlayer()
  const [today] = useState(() => localDate(Date.now()))
  // The last "Show earlier weeks" goes as it is pressed: focus that would fall to the page goes to the first week shown.
  const earlier = useRef<HTMLElement>(null)
  useEffect(() => {
    if (document.activeElement === document.body)
      earlier.current?.querySelector<HTMLElement>('summary, button')?.focus()
  }, [shown])

  useEffect(() => {
    let live = true
    Promise.all([db.sessions.toArray(), db.attempts.toArray(), db.recordings.toArray()])
      .then(([sessions, attempts, takes]) => live && setData({ sessions, attempts, takes }))
      .catch(() => live && setData({ sessions: [], attempts: [], takes: [] })) // no IndexedDB: nothing saved
    return () => void (live = false)
  }, [])

  const weeks = useMemo(() => (data ? journalWeeks(data, today) : []), [data, today])
  const lookup = useMemo(
    () => ({ attempts: bySession(data?.attempts ?? []), takes: bySession(data?.takes ?? []) }),
    [data],
  )
  const star = (id: number, starred: boolean) => {
    setData((d) => d && { ...d, takes: d.takes.map((t) => (t.id === id ? { ...t, starred } : t)) })
    starTake(id, starred).catch((e: unknown) => console.warn('Could not star the take', e))
  }

  if (!data) return <Page title="Journal">{null}</Page>
  if (!weeks.length)
    return (
      <Page title="Journal">
        <section className="flex flex-col gap-2">
          <p className="text-lg font-extrabold">Nothing here yet.</p>
          <p className="text-lg">
            Each session you play on Today shows here: its blocks, what they saved, your takes and a short
            review of the week.
          </p>
          <Link
            to="/today"
            className="inline-flex min-h-11 items-center self-start text-lg font-semibold underline"
          >
            Go to Today
          </Link>
        </section>
      </Page>
    )

  const thisWeek = mondayOf(today)
  return (
    <Page title="Journal">
      <Segmented label="View" variant="tabs" value={tab} options={TABS} onChange={setTab} />
      {tab === 'takes' ? (
        <TakesView takes={data.takes} player={player} onStar={star} />
      ) : (
        <>
          {weeks.slice(0, shown).map(({ monday, sessions }, i) => {
            const range = `${short(monday)} – ${short(addDays(monday, 6))}`
            const name =
              monday === thisWeek ? 'This week' : monday === addDays(thisWeek, -7) ? 'Last week' : 'Week'
            return (
              <Panel
                key={monday}
                ref={i && i === shown - WEEKS ? earlier : undefined}
                title={`${name} · ${range}`}
              >
                <WeekReview review={weekReview(data.attempts, data.sessions, monday)} />
                {monday === thisWeek && (
                  <FocusLine
                    monday={monday}
                    suggested={weekReview(data.attempts, data.sessions, addDays(monday, -7)).suggested}
                  />
                )}
                {sessions.length > 0 && (
                  <div className="flex flex-col">
                    {sessions.map((s) => (
                      <SessionEntry
                        key={s.id}
                        s={s}
                        attempts={lookup.attempts.get(s.id!) ?? []}
                        takes={lookup.takes.get(s.id!) ?? []}
                        player={player}
                        onStar={star}
                      />
                    ))}
                  </div>
                )}
              </Panel>
            )
          })}
          {weeks.length > shown && (
            <Button className="self-start phone:self-stretch" onClick={() => setShown((n) => n + WEEKS)}>
              Show earlier weeks
            </Button>
          )}
          {data.takes.length > 0 && <p className="text-base text-muted">{KEEP_RULE}</p>}
        </>
      )}
    </Page>
  )
}
