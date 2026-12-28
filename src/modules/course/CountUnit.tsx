import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useMic } from '../../audio/mic'
import { onAttempt, saveAttempt, type Attempt } from '../../data/db'
import { checkExercise } from '../../practice/course'
import { Stepper } from '../../ui/Engraving'
import { DegreesDrill } from '../ear/DegreesTab'
import { IntervalsTab } from '../ear/IntervalsTab'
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
  if (unit === '2.4') return <TechniqueDrill id={day % 2 ? 'vibrato' : 'bend'} />
  switch (day % 4) {
    case 0:
      // The chord tones one time round, all seven the next.
      return <DegreesDrill tonic={tonic} set={Math.floor(day / 4) % 2 ? 'major' : 'chordTones'} />
    case 1:
      return <QualityDrill />
    case 2:
      return <IntervalsTab header={null} />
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
        if (result)
          saveAttempt({ exercise: checkExercise(id), item: text, result, source }).catch((e) =>
            console.warn('Could not save the check', e),
          )
      }),
    [parts, id],
  )
  const c = count(parts, tries)
  if (id === '1.1') return <FindNoteDrill header={<Tally c={c} at={0} />} />
  if (id === '2.4') {
    const now = c.parts[0]!.state === 'met' ? 1 : 0
    return <TechniqueDrill id={now ? 'vibrato' : 'bend'} nav={<Tally c={c} at={now} />} />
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

/** Where the check stands: its parts, the count in the part on screen, and what passes it. */
function Tally({ c, at }: { c: ReturnType<typeof count>; at: number }): ReactNode {
  const micOn = useMic((m) => m.status === 'on')
  const p = c.parts[at]!
  const speed = micOn || p.medianMs !== undefined ? ', half in 3 s' : ', not timed'
  return (
    <section aria-label="Check" className="flex flex-col gap-2">
      {c.parts.length > 1 && (
        <Stepper
          steps={c.parts.map((x) => x.what[0]!.toUpperCase() + x.what.slice(1))}
          current={at}
          label="Parts"
        />
      )}
      {/* One line, so that on a phone the buttons under the prompt stay clear of the neck. */}
      <p className="text-base tabular-nums" role="status">
        <span className="font-extrabold">
          {p.n} of {p.atMost && 'at most '}
          {p.of} · {p.right} right
        </span>{' '}
        <span className="text-muted">
          {p.need} to pass{p.withinMs !== undefined && speed}
        </span>
      </p>
    </section>
  )
}
