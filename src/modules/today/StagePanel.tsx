import { useMemo } from 'react'
import { Link } from 'react-router'
import type { Attempt } from '../../data/db'
import { formatDay, localDate } from '../../practice/calendar'
import { STAGES, stageOf, type StageId } from '../../practice/curriculum'
import { AREAS, MIN_TRIES, mastery } from '../../practice/progress'
import type { Lean } from '../../practice/routine'
import { Actions, Button, Chip } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Panel } from '../../ui/Field'
import { NotSaving } from '../../ui/NotSaving'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { Verdict } from '../../ui/Verdict'
import { FocusLine } from '../journal/FocusLine'
import { SkillMap } from '../progress/SkillMap'

/** First run (no stage yet): the re-entry check, or pick a stage by hand. → runs the check (Today binds it). */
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
          singing back. At the end it suggests a stage to start from, and you choose.
        </p>
        <Button variant="primary" size="lg" kbd="ArrowRight" className="phone:w-full" onClick={onCheck}>
          Run the 12-minute check
        </Button>
      </section>
      <Panel title="Or pick a stage">
        <p className="text-base text-muted">
          The stage only shapes Today&rsquo;s routine. Every page stays open.
        </p>
        <ul className="grid grid-cols-2 gap-2 md:grid-cols-3">
          {STAGES.map((s) => (
            <li key={s.id}>
              <Chip onClick={() => set({ stage: s.id })} className="h-full w-full py-2">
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

/**
 * The stage panel: where Today's material comes from, the stage's capstone (try it now, unless today's session runs
 * it), the week's focus, a compact skill map folded under its weakest area, and a quiet way to run the check again.
 */
export function StagePanel(props: {
  stage: StageId
  attempts: Attempt[]
  monday: string
  /** The focus last week's review suggests; null hides the focus line (the Monday card shows it). */
  suggested?: { text: string; lean?: Lean } | null
  focus: boolean
  /** Today is capstone day (the Application block runs it). */
  due: boolean
  /** The capstone weekday's name. */
  day: string
  onTry: () => void
  onCheck: () => void
}) {
  const { stage, attempts } = props
  const s = stageOf(stage)
  const map = useMemo(() => mastery(attempts, Infinity), [attempts])
  const passed = attempts.find((a) => a.exercise === s.capstone.exercise && a.result === 'pass')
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
    <Panel title={`Stage ${stage} of 7 · ${s.name}`}>
      <div className="flex flex-col items-start gap-2">
        <p className="text-lg">
          <span className="text-muted">Capstone: </span>
          <span className="font-extrabold">{s.capstone.title}</span>
        </p>
        <p className="max-w-2xl text-lg">{s.capstone.task}</p>
        <p className="text-base text-muted">Mic pass: {s.capstone.mic}</p>
        {passed ? (
          <Verdict
            kind="pass"
            title="Passed"
            detail={formatDay(localDate(passed.time), { month: 'long', day: 'numeric' })}
          />
        ) : (
          <p className="text-base">
            {props.due
              ? 'Today is capstone day: the Application block runs it.'
              : `Capstone day is ${props.day}.`}
          </p>
        )}
        {!props.due && (
          <Button className="mt-1" onClick={props.onTry}>
            Try the capstone
          </Button>
        )}
      </div>
      {props.focus && <FocusLine monday={props.monday} suggested={props.suggested} />}
      <Disclosure label="Skill map" summary={summary}>
        <p className="text-sm text-muted">
          The last 40 tries per area, out of 100, once an area has {MIN_TRIES}.
        </p>
        <SkillMap mastery={map} compact />
        <Link
          to="/progress"
          className="inline-flex min-h-11 items-center self-start font-semibold text-ink underline"
        >
          Progress: every area in full
        </Link>
      </Disclosure>
      <div>
        <Button variant="ghost" className="-ml-4" onClick={props.onCheck}>
          Run the check again
        </Button>
      </div>
    </Panel>
  )
}

/** A higher stage is open (a capstone passed): → Move up, ← Not yet (Today binds the keys and remembers a no). */
export function NextStage(props: {
  open: StageId
  passed: boolean
  onMove: () => void
  onDecline: () => void
}) {
  const { open } = props
  return (
    <Panel title={`Stage ${open} is open`}>
      <p className="max-w-2xl text-lg">
        {props.passed ? `You passed the stage ${open - 1} capstone. ` : 'The check placed you there. '}
        Move up to stage {open}, {stageOf(open).name}?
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
