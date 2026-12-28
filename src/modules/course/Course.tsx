import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { db, onAttempt, type Attempt } from '../../data/db'
import { dayNumber, localDate } from '../../practice/calendar'
import { UNITS, unitStates, type Unit, type UnitId } from '../../practice/course'
import { ANCHOR, levelKey, type LevelId } from '../../practice/curriculum'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { LessonPlayer } from './LessonPlayer'
import { Outline } from './Outline'
import { UnitBlock } from './UnitBlock'
import type { RunId } from './UnitFold'

const RUNS: Record<RunId, string> = { lesson: 'Lesson', drill: 'Drill', check: 'Check' }

/**
 * The course: the eight levels with their units, where Matt is, what is next and what is passed. A unit's lesson, drill
 * and check run right here, in the page's place: `?unit=1.3&do=check`, so the browser's Back returns to the outline.
 */
export function Course() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { outline?: true } | null }
  const later = useSettings((s) => s.later)
  const [today] = useState(() => localDate(Date.now()))
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  useEffect(() => {
    let live = true
    db.attempts
      .toArray()
      .catch((): Attempt[] => []) // no IndexedDB: nothing saved
      .then((a) => live && setAttempts(a))
    const off = onAttempt((a) => setAttempts((x) => x && [...x, a]))
    return () => {
      live = false
      off()
    }
  }, [])

  const unit = UNITS.find((u) => u.id === params.get('unit'))
  const run = Object.keys(RUNS).find((r) => r === params.get('do')) as RunId | undefined
  /** The unit run last: the outline opens on it again. */
  const [last, setLast] = useState(unit?.id)

  if (!attempts)
    return (
      <Page title="Course">
        <p className="text-lg text-muted">Reading your practice…</p>
      </Page>
    )
  // A locked unit's check waits, by its address too; its lesson and drill never do.
  const locked =
    unit && unitStates(levelOfUnit(unit), attempts, later).find((s) => s.unit === unit)!.status === 'locked'
  if (unit && run && !(run === 'check' && locked))
    return (
      <Run
        key={`${unit.id} ${run}`}
        unit={unit}
        run={run}
        today={today}
        // Back to the outline's own history entry; a page opened on a run has none.
        onBack={() => (state?.outline ? navigate(-1) : setParams({}, { replace: true }))}
      />
    )
  const onRun = (id: UnitId, what: RunId) => {
    setLast(id)
    setParams({ unit: id, do: what }, { state: { outline: true } })
  }
  return <Outline attempts={attempts} today={today} last={last} onRun={onRun} />
}

const levelOfUnit = (unit: Unit) => Number(unit.id[0]) as LevelId

/** One unit's lesson, drill or check on the whole page, under a way back. */
function Run(props: { unit: Unit; run: RunId; today: string; onBack: () => void }) {
  const { unit, run, today, onBack } = props
  const heading = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0) // on a phone the outline may have been scrolled far down
    heading.current?.focus({ preventScroll: true })
  }, [])
  return (
    <div className="flex h-full flex-col phone:block">
      <div className="flex shrink-0 items-center gap-3 border-b border-line px-8 py-1.5 phone:px-4">
        <Button variant="ghost" className="-ml-4 shrink-0" icon={<Icon name="arrow-left" />} onClick={onBack}>
          Course
        </Button>
        <p ref={heading} tabIndex={-1} className="min-w-0 text-base outline-none!">
          <span className="font-extrabold">{RUNS[run]}</span>{' '}
          <span className="text-muted">
            {unit.id} <ChartText text={unit.title} />
          </span>
        </p>
      </div>
      <div className="min-h-0 flex-1">
        {run === 'lesson' ? (
          <LessonPlayer unit={unit.id} kind="new" onDone={onBack} />
        ) : (
          <UnitBlock
            unit={unit.id}
            check={run === 'check'}
            tonic={levelKey(levelOfUnit(unit), today)}
            day={dayNumber(today) - ANCHOR}
            onDone={onBack}
          />
        )}
      </div>
    </div>
  )
}
