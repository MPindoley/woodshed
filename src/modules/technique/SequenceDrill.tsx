import { useState } from 'react'
import type { FretNote } from '../../theory/types'
import { Check } from '../../ui/Button'
import { Segmented } from '../../ui/Field'
import { music } from '../../ui/music'
import { useNeck } from '../../ui/settings'
import { usePhone } from '../../ui/usePhone'
import { useListen } from '../../ui/useListen'
import { Verdict } from '../../ui/Verdict'
import { playSteps } from './demo'
import { chordShape, doubleStops, pattern, rakeNote, trill } from './drills'
import { Frame, type DrillProps } from './Frame'
import { useGrade } from './useGrade'

type Kind = 'thirds' | 'sixths'

const PAIRS = { thirds: '3rds on strings 3-2', sixths: '6ths on strings 3-1' }

/**
 * The notes to hear in order (one step: a note, or the two of a double stop), the demo's spacing, and what to play
 * in words (ASCII: it is also the saved attempt's item).
 */
function stepsFor(drill: DrillProps, neck: ReturnType<typeof useNeck>, kind: Kind) {
  const { id, tonic } = drill
  if (id === 'legato') {
    const t = trill(tonic, neck)
    return { steps: t.map((n) => [n]), gap: 0.14, heading: `Trill ${t[0]!.note} and ${t[1]!.note}` }
  }
  if (id === 'double-stop') return { steps: doubleStops(tonic, kind, neck), gap: 0.55, heading: PAIRS[kind] }
  if (id === 'rake') {
    const n = rakeNote(tonic, neck)
    return { steps: [[n]], gap: 0, heading: `Rake into ${n.note}` }
  }
  const shape = chordShape(tonic, neck)
  return id === 'hybrid'
    ? {
        steps: pattern(shape, 'hybrid'),
        gap: 0.25,
        heading: `Hybrid picking on ${tonic}`,
        fingers: 'pick m a m pick m a m'.split(' '),
      }
    : {
        steps: pattern(shape, 'fingerstyle'),
        gap: 0.28,
        heading: `p i m a m i on ${tonic}`,
        fingers: 'p i m a m i'.split(' '),
      }
}

/**
 * The drills the mic checks note by note, in order: the legato trill, double stops (a pair counts by both notes
 * or the strum), the rake's landing note, hybrid picking and p i m a. Every step heard is the mic's pass.
 */
export function SequenceDrill(drill: DrillProps) {
  const neck = useNeck()
  const [kind, setKind] = useState<Kind>('thirds')
  const { steps, gap, heading, fingers } = stepsFor(drill, neck, kind)
  const rake = drill.id === 'rake'
  const phone = usePhone()
  // A rake: the pick drags across three muted strings (scratches) into the note.
  const demo = () => (rake ? playSteps([[], [], [], ...steps], 0.035) : playSteps(steps, gap))
  const grade = useGrade(drill.id, heading, demo, drill.onDone)
  const [at, setAt] = useState({ round: 0, i: 0 })
  const i = at.round === grade.round ? at.i : 0
  const step = steps[i]
  const { pass } = grade
  const listen = useListen(
    step ? [step.map((n) => ({ note: n.note, midi: n.midi }))] : [],
    grade.round * 100 + i,
    () => {
      if (i + 1 === steps.length) pass()
      setAt({ round: grade.round, i: i + 1 })
    },
    grade.since,
  )
  const cells = [...new Map(steps.flat().map((n) => [`${n.string}:${n.fret}`, n])).values()]
  // A phone strip shows a few frets: spotlight every note when they sit that close (a trill), else the next step, so
  // the strip scrolls to it (9 pairs span 7–15).
  const all = cells.map((n) => n.fret)
  const near = Math.max(...all) - Math.min(...all) <= 2 ? all : (step ?? []).map((n) => n.fret)

  return (
    <Frame
      drill={drill}
      grade={grade}
      heading={heading}
      mic="With the mic on, it hears each note in order."
      settings={
        drill.id === 'double-stop'
          ? {
              label: 'Pairs',
              summary: PAIRS[kind],
              body: (
                <Segmented
                  label="Pairs"
                  value={kind}
                  options={[
                    ['thirds', '3rds, strings 3-2'],
                    ['sixths', '6ths, strings 3-1'],
                  ]}
                  onChange={setKind}
                />
              ),
            }
          : undefined
      }
      check={<Steps steps={steps} at={i} fingers={fingers} />}
      status={
        grade.micPass ? (
          <Verdict
            kind="pass"
            title="Heard it"
            detail={steps.length > 1 ? `all ${steps.length} in order` : undefined}
          />
        ) : listen.listening && listen.message ? (
          <Verdict kind="unsure" title={listen.message} />
        ) : listen.listening ? (
          <Verdict kind="info" title="Listening…" detail={step && `next: ${names(step)}`} />
        ) : null
      }
      board={{
        notes: cells,
        rings: step ?? [],
        window:
          phone && step?.length ? [Math.max(0, Math.min(...near) - 1), Math.max(...near) + 1] : undefined,
        label: `${music(heading)}: ${steps.map(names).join(', ')}`,
        caption: rake
          ? `Rake into ${names(steps[0]!)} on string 1`
          : drill.id === 'legato'
            ? `Trill ${names(steps[0]!)} and ${names(steps[1]!)}, string ${steps[0]![0]!.string}`
            : `${steps.length} ${drill.id === 'double-stop' ? 'pairs' : 'notes'}; the ring marks the next`,
      }}
    />
  )
}

const names = (step: FretNote[]) => step.map((n) => music(n.note)).join(' + ')

/**
 * The steps in equal columns, up to 8 a row and the rows balanced (9 pairs go 5 + 4), so a phone never wraps a lone
 * box: heard ones quiet with a check, the next one in heavy ink; the finger under each, if given.
 */
function Steps({ steps, at, fingers }: { steps: FretNote[][]; at: number; fingers?: string[] }) {
  const cols = Math.ceil(steps.length / Math.ceil(steps.length / 8))
  return (
    <ol
      aria-label="Notes in order"
      className={`grid gap-x-1.5 ${fingers ? 'gap-y-7 pb-6' : 'gap-y-1.5'}`}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 4.5rem))` }}
    >
      {steps.map((s, i) => (
        <li
          key={i}
          aria-current={i === at ? 'step' : undefined}
          aria-label={`${names(s)}${fingers ? `, ${fingers[i]}` : ''}${i < at ? ', heard' : ''}`}
          className={`relative flex min-h-11 flex-col items-center justify-center rounded-sm px-1 text-lg font-extrabold leading-tight ${i < at ? 'border border-line text-muted' : i === at ? 'border-[2.5px] border-ink' : 'border border-line font-semibold'}`}
        >
          {i < at && <Check className="absolute top-1 left-1 size-2.5" />}
          {[...s].reverse().map((n, j) => (
            <span key={j}>{music(n.note)}</span>
          ))}
          {fingers && (
            <span className="absolute top-full pt-0.5 text-sm font-semibold text-muted">{fingers[i]}</span>
          )}
        </li>
      ))}
    </ol>
  )
}
