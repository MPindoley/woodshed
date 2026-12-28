import { useEffect, useRef } from 'react'
import { TabStaff } from '../../fretboard/TabStaff'
import { stepsOf, type Line } from '../../practice/lesson-lines'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { LickNeck, LickTab } from '../vocab/LickTab'
import { Notation } from '../vocab/Notation'

/** A card's line above the neck: its chart, and its staff, tab or counted rhythm. `step` is the one sounding now. */
export function LessonPicture({ line, step }: { line: Line; step: number | null }) {
  const { show, notes, label, perBeat } = line
  // The pedal can't scroll: a long tab brings the bar that sounds into view.
  const tab = useRef<HTMLDivElement>(null)
  const bar = step === null ? null : Math.floor(step / (4 * perBeat))
  useEffect(() => {
    if (bar) tab.current?.querySelectorAll('svg')[bar]?.scrollIntoView({ block: 'nearest' })
  }, [bar])
  return (
    <>
      {line.chart && <Chart line={line} step={step} />}
      {show === 'staff' && (
        // Notation leaves room over the staff for bends and slurs, which no lesson draws: the neck needs it.
        <div className="-mt-7">
          <Notation notes={notes} lick={line} tonic={line.tonic} />
        </div>
      )}
      {/* Lessons count frets from the nut. */}
      {show === 'tab' && (
        <div ref={tab} className="[&_svg]:scroll-mb-28">
          <LickTab notes={notes} perBeat={perBeat} current={step} capo={0} label={label} />
        </div>
      )}
      {show === 'rhythm' && <Count line={line} step={step} />}
    </>
  )
}

/** The bars in fours, the one that sounds boxed in heavy ink, with what to do in each. */
function Chart({ line, step }: { line: Line; step: number | null }) {
  const bars = line.chart!.split(' ')
  const now = step === null ? null : Math.floor((step / stepsOf(line)) * bars.length)
  return (
    <ol aria-label="Chart" className="grid max-w-xl grid-cols-4 gap-1.5">
      {bars.map((bar, i) => (
        <li
          key={i}
          aria-current={now === i || undefined}
          className={`flex min-h-12 min-w-0 phone:min-h-9 flex-col justify-center rounded-sm px-2 py-1 ${now === i ? 'border-[3px] border-ink' : 'm-px border border-rule'}`}
        >
          <span className="text-xl font-extrabold">
            <NumberLabel label={bar} />
          </span>
          {line.cues?.[i] && <span className="text-sm leading-tight font-semibold">{line.cues[i]}</span>}
        </li>
      ))}
    </ol>
  )
}

/** A rhythm with its count, and the hand going down and up through every 16th: faint where it misses the strings. */
function Count({ line, step }: { line: Line; step: number | null }) {
  const cols = Array.from({ length: stepsOf(line) }, (_, i) => {
    const hit = line.notes.some((n) => n.at === i)
    return {
      notes: hit ? [{ string: 1, text: 'x' }] : [],
      stroke: i % 2 ? ('up' as const) : ('down' as const),
      rest: !hit,
    }
  })
  return <TabStaff cols={cols} strings={1} current={step} label={line.label} />
}

/** The neck under a card: every note of the line, the ones sounding lit; or, over changing chords, only those. */
export function LessonNeck({ line, step }: { line: Line; step: number | null }) {
  const now = step ?? 0
  const moment = line.changes && line.notes.filter((n) => n.at <= now && now < n.at + n.dur)
  return (
    <LickNeck
      notes={moment || line.notes}
      step={moment ? null : step}
      label={music(line.label)}
      labels={line.names ? 'notes' : 'degrees'}
    />
  )
}
