import { useMemo } from 'react'
import { Link } from 'react-router'
import type { Attempt } from '../../data/db'
import { formatDay, localDate } from '../../practice/calendar'
import { unitStates, type CourseDay } from '../../practice/course'
import { LEVELS, levelOf, type Capstone, type LevelId } from '../../practice/curriculum'
import { AREAS, MIN_TRIES, mastery } from '../../practice/progress'
import type { Lean } from '../../practice/routine'
import { Actions, Button, Chip } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Panel } from '../../ui/Field'
import { ChartText } from '../../ui/NumberLabel'
import { NotSaving } from '../../ui/NotSaving'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { Verdict } from '../../ui/Verdict'
import { FocusLine } from '../journal/FocusLine'
import { SkillMap } from '../progress/SkillMap'

/** First run (no level yet): the re-entry check, or pick a level by hand. → runs the check (Today binds it). */
export function FirstRun({ onCheck }: { onCheck: () => void }) {
  const set = useSettings((s) => s.set)
  return (
    <Page title="Today">
      <NotSaving />
      <section aria-label="Start here" className="flex flex-col items-start gap-4">
        <p className="max-w-3xl text-3xl leading-tight font-extrabold md:text-4xl">
          Start with a 12-minute check
        </p>
        <p className="max-w-2xl text-lg text-muted">
          One short block per area: tuning, time, finding notes, triads, a pentatonic box, degrees by ear and
          singing back. At the end it suggests a level to start from, and you choose.
        </p>
        <Button variant="primary" size="lg" kbd="ArrowRight" className="phone:w-full" onClick={onCheck}>
          Run the 12-minute check
        </Button>
      </section>
      <Panel title="Or pick a level">
        <p className="text-base text-muted">
          The level only shapes Today&rsquo;s routine. Every page stays open.
        </p>
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {LEVELS.map((s) => (
            <li key={s.id}>
              <Chip onClick={() => set({ level: s.id })} className="h-full w-full py-2">
                <span className="text-2xl leading-tight font-extrabold">{s.id}</span>
                <span className="text-base">{s.name}</span>
              </Chip>
            </li>
          ))}
        </ul>
      </Panel>
    </Page>
  )
}

/** A capstone in words: its title, what to play and what a mic pass needs; the day it passed, once it has. */
export function CapstoneBrief({ capstone: c, attempts }: { capstone: Capstone; attempts: Attempt[] }) {
  const passed = attempts.find((a) => a.exercise === c.exercise && a.result === 'pass')
  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-lg">
        <span className="text-muted">Capstone: </span>
        <span className="font-extrabold">{c.title}</span>
      </p>
      <p className="max-w-2xl text-lg">{c.task}</p>
      <p className="text-base text-muted">Mic pass: {c.mic}</p>
      {passed && (
        <Verdict
          kind="pass"
          title="Passed"
          detail={formatDay(localDate(passed.time), { month: 'long', day: 'numeric' })}
        />
      )}
    </div>
  )
}

/** A link to another page, a finger tall. */
export const PageLink = ({ to, children }: { to: string; children: string }) => (
  <Link to={to} className="inline-flex min-h-11 items-center font-semibold text-ink underline">
    {children}
  </Link>
)

/**
 * The level panel: where Today's material comes from, its course units (how many are passed, which are under way), the
 * level's capstone (try it now, unless today's session runs it), the week's focus, a compact skill map folded under its weakest area, and a quiet way to run the check again.
 */
export function LevelPanel(props: {
  level: LevelId
  attempts: Attempt[]
  monday: string
  /** The focus last week's review suggests; null hides the focus line (the Monday card shows it). */
  suggested?: { text: string; lean?: Lean } | null
  focus: boolean
  /** The course units under way; unset once they are all passed, or at a level without units. */
  course?: CourseDay
  /** Today is capstone day (it takes the Solo block's place). */
  due: boolean
  /** The capstone weekday's name. */
  day: string
  onTry: () => void
  onCheck: () => void
}) {
  const { level, attempts, course } = props
  const later = useSettings((x) => x.later)
  const units = unitStates(level, attempts, later)
  const s = levelOf(level)
  const c = s.capstone
  const map = useMemo(() => mastery(attempts, Infinity), [attempts])
  const passed = attempts.some((a) => a.exercise === c?.exercise && a.result === 'pass')
  const scored = AREAS.filter((a) => map[a.id].score !== null).sort(
    (a, b) => map[a.id].score! - map[b.id].score!,
  )
  const weakest = scored[0]
  const unscored = AREAS.length - scored.length
  // "weakest" only among two or more areas; those without a score yet are named as a count, not as weak.
  const summary = weakest
    ? [
        `${scored.length > 1 ? 'weakest: ' : ''}${weakest.name} ${map[weakest.id].score}`,
        unscored && `${unscored} without a score yet`,
      ]
        .filter(Boolean)
        .join(' · ')
    : AREAS.some((a) => map[a.id].tries)
      ? 'too few tries for a score yet'
      : 'nothing saved yet'
  return (
    <Panel title={`Level ${level} of 8 · ${s.name}`}>
      <p className="max-w-2xl text-lg">At the end you can {s.can}.</p>
      {units.length > 0 && (
        <div className="flex flex-col items-start">
          <p className="max-w-2xl text-lg">
            {units.filter((u) => u.status === 'passed').length} of {units.length} units passed.
            {course && (
              <>
                {' '}
                Under way:{' '}
                <ChartText text={course.units.map(({ unit }) => `${unit.id} ${unit.title}`).join(' and ')} />.
              </>
            )}
          </p>
          <PageLink to="/course">Every unit, on the Course page</PageLink>
        </div>
      )}
      {c ? (
        <div className="flex flex-col items-start gap-2">
          <CapstoneBrief capstone={c} attempts={attempts} />
          {!passed && (
            <p className="text-base">
              {props.due
                ? 'Today is capstone day: the Capstone block runs it.'
                : course && !course.ready
                  ? 'It comes up once the level’s units are passed or set aside.'
                  : `Capstone day is ${props.day}.`}
            </p>
          )}
          {!props.due && (
            <Button className="mt-1" onClick={props.onTry}>
              Try the capstone
            </Button>
          )}
        </div>
      ) : (
        <p className="max-w-2xl text-base text-muted">
          This level has no capstone yet. When you are ready, pick level {level + 1} in Practice settings.
        </p>
      )}
      {props.focus && <FocusLine monday={props.monday} suggested={props.suggested} />}
      <Disclosure label="Skill map" summary={summary}>
        <p className="text-sm text-muted">
          The last 40 tries per area, out of 100, once an area has {MIN_TRIES}.
        </p>
        <SkillMap mastery={map} compact />
        <div>
          <PageLink to="/progress">Progress: every area in full</PageLink>
        </div>
      </Disclosure>
      <div>
        <Button variant="ghost" className="-ml-4" onClick={props.onCheck}>
          Run the check again
        </Button>
      </div>
    </Panel>
  )
}

/** A higher level is open (a capstone passed): → Move up, ← Not yet (Today binds the keys and remembers a no). */
export function NextLevel(props: {
  open: LevelId
  passed: boolean
  onMove: () => void
  onDecline: () => void
}) {
  const { open } = props
  return (
    <Panel title={`Level ${open} is open`}>
      <p className="max-w-2xl text-lg">
        {props.passed ? `You finished level ${open - 1}. ` : 'The check placed you there. '}
        Move up to level {open}, {levelOf(open).name}?
      </p>
      <p className="text-base text-muted">
        Moving up changes Today&rsquo;s keys, drills and charts. Every page stays open either way.
      </p>
      <Actions>
        <Button size="lg" kbd="ArrowLeft" onClick={props.onDecline}>
          Not yet
        </Button>
        <Button variant="primary" size="lg" kbd="ArrowRight" onClick={props.onMove}>
          Move up
        </Button>
      </Actions>
    </Panel>
  )
}
