import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useMic } from '../../audio/mic'
import { onAttempt, saveAttempt, type Attempt } from '../../data/db'
import { checkExercise } from '../../practice/course'
import { DegreesDrill } from '../ear/DegreesTab'
import { ProgressionsTab } from '../ear/ProgressionsTab'
import { QualityDrill } from '../ear/QualityDrill'
import { FindNoteDrill } from '../notes/FindNote'
import { TechniqueDrill } from '../technique/TechniqueDrill'
import { CHECKS, count } from './count'
import type { UnitProps } from './UnitBlock'

/** The units made of single graded items (1.1, 1.6, 2.4): the drill as it is, or a check that counts it. */
export function CountUnit(props: UnitProps) {
  return props.check ? <Counted {...props} /> : <Daily {...props} />
}

function Daily({ unit, tonic, day }: UnitProps) {
  if (unit === '1.1') return <FindNoteDrill />
  if (unit === '2.4') return <TechniqueDrill id={day % 2 ? 'vibrato' : 'bend'} brief />
  // The check's three parts, so three days meet them all.
  switch (day % 3) {
    case 0:
      return <DegreesDrill tonic={tonic} set="major" />
    case 1:
      return <QualityDrill />
    default:
      return <ProgressionsTab tonic={tonic} level={1} header={null} auto />
  }
}

/**
 * Counts the drill's saved attempts part by part, and saves the check once, as soon as it is decided (UnitBlock then
 * shows the result). The count is state, so Today's pause keeps it; a check cut short saves nothing.
 */
function Counted({ unit, tonic }: UnitProps) {
  const id = unit as keyof typeof CHECKS
  const parts = CHECKS[id]
  const [tries, setTries] = useState<readonly Attempt[]>([])
  // What the listener has counted: two attempts can come before a render.
  const all = useRef(tries)
  /** The ear check's part on screen: it moves on with → once the part's last answer has been seen. */
  const [at, setAt] = useState(0)
  useEffect(
    () =>
      onAttempt((a) => {
        if (count(parts, all.current).result || !parts.some((p) => p.exercise === a.exercise)) return
        all.current = [...all.current, a]
        setTries(all.current)
        const { result, source, text } = count(parts, all.current)
        // The result takes the drill's place at once, so it names the answer that decided it.
        const item = result === 'miss' ? `${text}. The last one was ${a.item}: too many missed to pass` : text
        if (result)
          saveAttempt({ exercise: checkExercise(id), item, result, source }).catch((e) =>
            console.warn('Could not save the check', e),
          )
      }),
    [parts, id],
  )
  const c = count(parts, tries)
  if (id === '1.1') return <FindNoteDrill header={<Tally c={c} at={0} />} targetMs={parts[0]!.withinMs} />
  if (id === '2.4') {
    const now = c.parts[0]!.state === 'met' ? 1 : 0
    return <TechniqueDrill id={now ? 'vibrato' : 'bend'} nav={<Tally c={c} at={now} />} brief />
  }
  const ear = {
    header: <Tally c={c} at={at} />,
    nameOnly: true,
    onNext: c.parts[at]!.state === 'met' ? () => setAt(at + 1) : undefined,
  }
  if (at === 0) return <DegreesDrill tonic={tonic} set="major" {...ear} />
  if (at === 1) return <QualityDrill {...ear} />
  return <ProgressionsTab tonic={tonic} level={1} header={ear.header} auto />
}

/**
 * Where the check stands: the count in the part on screen, and what passes it. One short line, so that on a phone the
 * drill under it stays clear of the neck.
 */
function Tally({ c, at }: { c: ReturnType<typeof count>; at: number }): ReactNode {
  const micOn = useMic((m) => m.status === 'on')
  const p = c.parts[at]!
  const speed = micOn || p.medianMs !== undefined ? ', half in 3 s' : ', not timed'
  return (
    <p className="text-base tabular-nums" role="status">
      <span className="font-extrabold">
        {p.what[0]!.toUpperCase() + p.what.slice(1)}:{' '}
        {p.atMost ? `${p.right} of ${p.need} right` : `${p.n} of ${p.of} · ${p.right} right`}
      </span>{' '}
      <span className="text-muted">
        {p.atMost ? `${p.of - p.n} tries left` : `${p.need} to pass`}
        {p.withinMs !== undefined && speed}
      </span>
    </p>
  )
}
