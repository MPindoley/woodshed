import { useState } from 'react'
import { formatDay, localDate } from '../../practice/calendar'
import type { UnitId, UnitState } from '../../practice/course'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { StepBox } from '../../ui/Engraving'
import { ChartText } from '../../ui/NumberLabel'
import { useSettings } from '../../ui/settings'

/** What a unit can run on the Course page (and in its URL). */
export type RunId = 'lesson' | 'drill' | 'check'
export type OnRun = (unit: UnitId, run: RunId) => void
// eslint-disable-next-line react-refresh/only-export-components -- the outline's own button says the same
export const RUN_WORDS: Record<RunId, string> = {
  lesson: 'Read the lesson',
  drill: 'Practice it',
  check: 'Try the check',
}

const day = (time: number) => formatDay(localDate(time), { month: 'long', day: 'numeric' })

/** A fold's title over where it stands in words, beside its number (once passed, a check takes the number's box). */
export const FoldLine = (props: {
  state: 'done' | 'current' | 'todo'
  mark: string | number
  title: string
  words: string
}) => (
  <span className="flex items-center gap-3">
    <StepBox state={props.state}>{props.state === 'done' ? undefined : props.mark}</StepBox>
    <span className="flex flex-col">
      <span>
        <ChartText text={props.state === 'done' ? `${props.mark} ${props.title}` : props.title} />
      </span>
      <span className="font-normal text-muted">{props.words}</span>
    </span>
  </span>
)

/** One unit: what passing it means, its daily drill and its check, and the ways into each. */
export function UnitFold(props: {
  s: UnitState
  /** Every unit of its level, for the ones it waits for. */
  level: UnitState[]
  underWay: boolean
  /** It was run last: its fold is open. */
  last: boolean
  onRun: OnRun
}) {
  const { s, underWay, onRun } = props
  const { unit, status, tries } = s
  const later = useSettings((x) => x.later)
  const set = useSettings((x) => x.set)
  const [open, setOpen] = useState(underWay || props.last)
  const waits = props.level
    .filter((x) => unit.needs.includes(x.unit.id) && x.status !== 'passed' && x.status !== 'later')
    .map((x) => x.unit.id)
    .join(' and ')
  const words = {
    passed: () => `Passed on ${day(tries.find((t) => t.result === 'pass')!.time)}`,
    open: () => (underWay ? 'Under way' : 'Open'),
    // Set aside, it comes back once the rest of its level is passed.
    later: () => (underWay ? 'Set aside, and back on Today' : 'Set aside'),
    locked: () => `Opens after ${waits}`,
  }[status]()
  const lastTry = tries.at(-1)
  const button = (run: RunId) => (
    <Button aria-label={`${RUN_WORDS[run]}: ${unit.title}`} onClick={() => onRun(unit.id, run)}>
      {RUN_WORDS[run]}
    </Button>
  )
  return (
    <li id={`unit-${unit.id}`}>
      <Disclosure
        open={open}
        onToggle={setOpen}
        label={
          <FoldLine
            state={status === 'passed' ? 'done' : underWay ? 'current' : 'todo'}
            mark={unit.id}
            title={unit.title}
            words={words}
          />
        }
      >
        <div className="flex max-w-2xl flex-col gap-2 text-lg text-pretty">
          <p>
            {status === 'passed' ? 'You can' : 'At the end you can'} <ChartText text={unit.can} />.
          </p>
          <p>
            <span className="text-muted">Daily drill: </span>
            <ChartText text={unit.drill} />
          </p>
          <p>
            <span className="text-muted">Check: </span>
            <ChartText text={unit.check.task} />
          </p>
          <p>
            <span className="text-muted">To pass: </span>
            <ChartText text={unit.check.mark} />.
          </p>
          {lastTry && (
            <p className="text-base">
              {tries.length === 1 ? 'Tried once, on' : `Tried ${tries.length} times, the last on`}{' '}
              {day(lastTry.time)}: {lastTry.result === 'pass' ? 'passed' : 'not yet'}.
            </p>
          )}
          {status === 'locked' && (
            <p className="text-base text-muted">
              The check opens after {waits}. The lesson and the drill are open now.
            </p>
          )}
        </div>
        <Actions>
          {button('lesson')}
          {button('drill')}
          {status !== 'locked' && button('check')}
          {(status === 'open' || status === 'later') && (
            <Button
              variant="ghost"
              onClick={() =>
                set({ later: status === 'open' ? [...later, unit.id] : later.filter((id) => id !== unit.id) })
              }
            >
              {status === 'open' ? 'Set aside for later' : 'Bring it back'}
            </Button>
          )}
        </Actions>
      </Disclosure>
    </li>
  )
}
