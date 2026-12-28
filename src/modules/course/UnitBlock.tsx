import { useEffect, useRef, useState } from 'react'
import { onAttempt } from '../../data/db'
import { checkExercise, unitOf, type UnitId } from '../../practice/course'
import { Actions, Button } from '../../ui/Button'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Verdict } from '../../ui/Verdict'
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

/** How a check ended: what was heard or counted, in words. */
interface Result {
  passed: boolean
  words: string
}

/**
 * A unit's daily drill, or its check: once the check is graded, by the mic or by hand, its result. From there → goes on
 * (`onDone`) after a pass; after a "not yet" it goes to the unit's drill, for the rest of the block.
 */
export function UnitBlock({ onDone, onTake, ...props }: UnitProps & { onDone: () => void }) {
  const [result, setResult] = useState<Result | null>(null)
  const [drill, setDrill] = useState(false)
  const { unit } = props
  const check = props.check && !drill
  /** The last take in words; a check that counts items has none, and says them in its attempt. */
  const summary = useRef('')
  useEffect(
    () =>
      check
        ? onAttempt(
            (a) =>
              a.exercise === checkExercise(unit) &&
              a.result !== 'unsure' &&
              setResult({ passed: a.result === 'pass', words: summary.current || a.item }),
          )
        : undefined,
    [unit, check],
  )
  if (check && result)
    return <CheckDone unit={unit} {...result} onDone={result.passed ? onDone : () => setDrill(true)} />
  const View = VIEW[unit]
  return (
    <View
      key={String(check)}
      {...props}
      check={check}
      onTake={(t) => {
        summary.current = t.summary
        onTake?.(t)
      }}
    />
  )
}

function CheckDone({ unit, passed, words, onDone }: Result & { unit: UnitId; onDone: () => void }) {
  const { title } = unitOf(unit)
  useKeys({ ' ': onDone, ArrowRight: onDone })
  const next = passed ? 'Go on' : 'To its drill'
  // It takes the drill's place: read out, and from its top.
  const verdict = useRef<HTMLDivElement>(null)
  useEffect(() => {
    window.scrollTo(0, 0)
    verdict.current?.focus({ preventScroll: true })
  }, [])
  usePedal(undefined, next)
  return (
    <Page title={`Check: ${title}`}>
      <section aria-label="Result" className="flex flex-col gap-5">
        <div ref={verdict} tabIndex={-1} className="outline-none!">
          <Verdict
            size="lg"
            kind={passed ? 'pass' : 'info'}
            title={passed ? `Passed: ${title}` : 'Not yet'}
            detail={music(words)}
          />
        </div>
        {!passed && (
          <p className="max-w-2xl text-lg">
            The check comes back in a couple of days. Until then, its drill.
          </p>
        )}
        <Actions>
          <Button variant="primary" size="lg" kbd="ArrowRight" className="phone:col-start-2" onClick={onDone}>
            {next}
          </Button>
        </Actions>
      </section>
    </Page>
  )
}
