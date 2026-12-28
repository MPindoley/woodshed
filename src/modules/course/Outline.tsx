import { useEffect, useState } from 'react'
import type { Attempt } from '../../data/db'
import { courseDay, unitStates, type CourseDay, type UnitId, type UnitState } from '../../practice/course'
import { LEVELS, levelOf, type Level } from '../../practice/curriculum'
import { PIECES } from '../../theory/pieces'
import { Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Panel } from '../../ui/Field'
import { NotSaving } from '../../ui/NotSaving'
import { ChartText } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { CapstoneBrief, PageLink } from '../today/LevelPanel'
import { FoldLine, RUN_WORDS, UnitFold, type OnRun, type RunId } from './UnitFold'

const passedOf = (states: UnitState[]) =>
  `${states.filter((s) => s.status === 'passed').length} of ${states.length} units passed`
const capstonePassed = ({ capstone }: Level, attempts: Attempt[]) =>
  attempts.some((a) => a.exercise === capstone?.exercise && a.result === 'pass')

/** The next thing to do, as Today would: the new lesson, the check that is up, or the first drill. */
function nextRun({ lesson, check, units }: CourseDay): { unit: UnitId; run: RunId } | null {
  if (lesson?.kind === 'new') return { unit: lesson.unit, run: 'lesson' }
  if (check) return { unit: check, run: 'check' }
  return units[0] ? { unit: units[0].unit.id, run: 'drill' } : null
}

/** The course on one page: where Matt is and what is next, then every level, the current one open. */
export function Outline(props: {
  attempts: Attempt[]
  today: string
  /** The unit run last: its fold is open and takes the focus back. */
  last?: UnitId
  onRun: OnRun
}) {
  const { attempts, today, last, onRun } = props
  const picked = useSettings((s) => s.level)
  const later = useSettings((s) => s.later)
  const level = levelOf(picked ?? 1)
  const states = unitStates(level.id, attempts, later)
  const course = courseDay(level.id, today, attempts, later)
  const next = nextRun(course)
  useKeys(next ? { ArrowRight: () => onRun(next.unit, next.run) } : {})
  useEffect(() => {
    const fold = last && document.getElementById(`unit-${last}`)?.querySelector('summary')
    if (fold) {
      fold.scrollIntoView({ block: 'center' }) // clear of the band and the tab bar
      fold.focus({ preventScroll: true })
    } else window.scrollTo(0, 0)
  }, [last])
  return (
    <Page title="Course">
      <NotSaving />
      <section aria-label="Where you are" className="flex flex-col items-start gap-4">
        <div className="flex flex-col gap-2">
          <p className="max-w-3xl text-3xl leading-tight font-extrabold text-balance">
            Level {level.id} of 8: {level.name}
          </p>
          <p className="max-w-2xl text-lg">
            {states.length > 0 && `${passedOf(states)}. `}
            {next ? (
              <>
                Under way:{' '}
                <ChartText text={course.units.map(({ unit }) => `${unit.id} ${unit.title}`).join(' and ')} />.
              </>
            ) : !states.length ? (
              'Its units aren’t written yet. Until then, Today plays its drills.'
            ) : capstonePassed(level, attempts) ? (
              `Its capstone is passed too, so level ${level.id + 1} is open: move up on Today.`
            ) : (
              'Next is its capstone, on Today.'
            )}
          </p>
          {picked === null && (
            <p className="text-base text-muted">
              You haven&rsquo;t picked a level yet: the 12-minute check on Today suggests one.
            </p>
          )}
        </div>
        {next ? (
          <Button
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            className="phone:w-full"
            onClick={() => onRun(next.unit, next.run)}
          >
            {RUN_WORDS[next.run]}: {next.unit}
          </Button>
        ) : (
          <PageLink to="/today">Go to Today</PageLink>
        )}
      </section>
      <Panel title="The eight levels">
        <p className="max-w-2xl text-base text-pretty text-muted">
          Today brings each unit&rsquo;s lesson, daily drill and check in turn. Here you can go straight to
          any of them.
        </p>
        <div className="flex flex-col">
          {LEVELS.map((l) => (
            <LevelFold
              key={l.id}
              level={l}
              course={l === level ? course : undefined}
              attempts={attempts}
              last={last}
              onRun={onRun}
            />
          ))}
        </div>
      </Panel>
      <Panel title="How a level ends">
        <p className="max-w-2xl text-lg">
          With its capstone, and a pass opens the next level. A longer, scored test is still to come.
        </p>
      </Panel>
      <Panel title="What the app can’t teach">
        <p className="max-w-2xl text-lg">
          It hears notes and time. It can&rsquo;t see your hands, notice tension or judge your tone in the
          room, and it can&rsquo;t be another musician. A teacher now and then, and playing with other people,
          cover those.
        </p>
      </Panel>
    </Page>
  )
}

/** A level: its name and how far it is; open, what it is for, its units and its capstone. */
function LevelFold(props: {
  level: Level
  /** What is under way, at the level Matt is on. */
  course?: CourseDay
  attempts: Attempt[]
  last?: UnitId
  onRun: OnRun
}) {
  const { level, course, attempts, last, onRun } = props
  const states = unitStates(
    level.id,
    attempts,
    useSettings((s) => s.later),
  )
  const [open, setOpen] = useState(!!course || !!last?.startsWith(`${level.id}.`))
  const words = states.length ? passedOf(states) : 'Units to come'
  const pieces = course ? PIECES.filter((p) => p.level === level.id) : []
  return (
    <Disclosure
      open={open}
      onToggle={setOpen}
      label={
        <FoldLine
          state={course ? 'current' : capstonePassed(level, attempts) ? 'done' : 'todo'}
          mark={level.id}
          title={level.name}
          words={course ? `You are here · ${words}` : words}
        />
      }
    >
      <p className="max-w-2xl text-lg">At the end you can {level.can}.</p>
      {states.length ? (
        <ul className="flex flex-col border-b border-line">
          {states.map((s) => (
            <UnitFold
              key={s.unit.id}
              s={s}
              level={states}
              underWay={!!course?.units.some((u) => u.unit === s.unit)}
              last={last === s.unit.id}
              onRun={onRun}
            />
          ))}
        </ul>
      ) : (
        <p className="text-lg">Its units aren&rsquo;t written yet.</p>
      )}
      {pieces.length > 0 && (
        <div>
          <p className="text-lg">Pieces to play at this level, on the Songs page:</p>
          <ul className="flex flex-wrap gap-x-6">
            {pieces.map((p) => (
              <li key={p.id}>
                <PageLink to={`/songs?song=${p.id}`}>{p.title}</PageLink>
              </li>
            ))}
          </ul>
        </div>
      )}
      {level.capstone ? (
        <CapstoneBrief capstone={level.capstone} attempts={attempts} />
      ) : (
        <p className="text-lg">Its capstone is still to come.</p>
      )}
      {course && !course.ready && level.capstone && (
        <p className="max-w-2xl text-base text-muted">
          Today brings the capstone up once the units are passed or set aside. You can try it there any time.
        </p>
      )}
    </Disclosure>
  )
}
