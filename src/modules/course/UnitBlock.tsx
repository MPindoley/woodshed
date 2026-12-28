import { useEffect, useState } from 'react'
import { onAttempt, type Attempt } from '../../data/db'
import { checkExercise, unitOf, type UnitId } from '../../practice/course'
import { Actions, Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import type { TakeNote } from '../solo/SoloDrill'
import { usePedal } from '../today/running'
import { BandUnit } from './BandUnit'
import { CountUnit } from './CountUnit'
import { LineUnit } from './LineUnit'

/** What every unit's drill and check gets, in Today's session and on the Course page. */
export interface UnitProps {
  unit: UnitId
  /** The check, saved once as `check-<unit>`, and not the daily drill. */
  check: boolean
  /** The week's key: a major tonic. */
  tonic: string
  /** Days since the rotations began: a drill's positions, shapes and parts take turns by it. */
  day: number
  /** A take that has ended, with `grade` while it still needs one: the session's time-up card grades it. */
  onTake?: (t: TakeNote) => void
}

const VIEW: Record<UnitId, (p: UnitProps) => React.ReactNode> = {
  '1.1': CountUnit,
  '1.2': BandUnit,
  '1.3': LineUnit,
  '1.4': LineUnit,
  '1.5': LineUnit,
  '1.6': CountUnit,
  '1.7': LineUnit,
  '2.1': LineUnit,
  '2.2': BandUnit,
  '2.3': BandUnit,
  '2.4': CountUnit,
  '2.5': BandUnit,
  '2.6': BandUnit,
  '2.7': LineUnit,
}

/** A unit's daily drill, or its check: once the check is graded, by the mic or by hand, its result and → goes on. */
export function UnitBlock({ onDone, ...props }: UnitProps & { onDone: () => void }) {
  const [graded, setGraded] = useState<Attempt | null>(null)
  const { unit, check } = props
  useEffect(
    () => (check ? onAttempt((a) => a.exercise === checkExercise(unit) && setGraded(a)) : undefined),
    [unit, check],
  )
  if (check && graded) return <CheckDone unit={unit} graded={graded} onDone={onDone} />
  const View = VIEW[unit]
  return <View {...props} />
}

function CheckDone({ unit, graded, onDone }: { unit: UnitId; graded: Attempt; onDone: () => void }) {
  const { title } = unitOf(unit)
  const passed = graded.result === 'pass'
  useKeys({ ' ': onDone, ArrowRight: onDone })
  usePedal(undefined, 'Go on')
  return (
    <Page title={`Check: ${title}`}>
      <section aria-label="Result" className="flex flex-col gap-5">
        <Status>
          <Verdict
            size="lg"
            kind={passed ? 'pass' : 'info'}
            title={passed ? `Passed: ${title}` : 'Not yet'}
            detail={graded.item}
          />
        </Status>
        {!passed && (
          <p className="max-w-2xl text-lg">
            Its drill goes on, and the check comes up again at the next session.
          </p>
        )}
        <Actions>
          <Button variant="primary" size="lg" kbd="ArrowRight" className="phone:col-start-2" onClick={onDone}>
            Go on
          </Button>
        </Actions>
      </section>
    </Page>
  )
}
