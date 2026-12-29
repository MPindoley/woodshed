import type { Attempt } from '../../data/db'
import { localDate } from '../../practice/calendar'
import { Check, Cross } from '../../ui/Button'
import { ChartText } from '../../ui/NumberLabel'
import { Sheet } from '../../ui/Sheet'
import { drillName } from '../../practice/drills'
import { TIMING } from '../../practice/progress'
import { day, seconds, signedCents, signedMs } from './format'

/** What a number stands on: its attempts, or (for minutes) the sessions' minutes. */
export interface Behind {
  title: string
  /** One line on what is listed. */
  note?: string
  attempts?: Attempt[]
  sessions?: { date: string; minutes: number; length: number }[]
}

const RESULT = {
  pass: { word: 'Passed', glyph: <Check className="size-3.5" /> },
  miss: { word: 'Missed', glyph: <Cross className="size-3.5" /> },
  unsure: {
    word: 'Not sure',
    glyph: (
      <span className="inline-grid size-3.5 place-items-center rounded-full border-[1.5px] border-current text-[0.5rem] font-extrabold">
        ?
      </span>
    ),
  },
}
const SOURCE = { mic: 'by the mic', self: 'your grade', answer: 'your answer' }
const time = (ms: number) =>
  new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })

/** ms as the drill meant it: a signed offset from the grid, a time to find, or a plain mean. */
function measure(a: Attempt) {
  const parts = []
  if (a.bpm !== undefined) parts.push(`${a.bpm} bpm`)
  if (a.ms !== undefined)
    parts.push(
      TIMING.test(a.exercise)
        ? signedMs(a.ms)
        : a.exercise === 'notes-find'
          ? seconds(a.ms)
          : `${Math.round(a.ms)} ms`,
    )
  if (a.cents !== undefined) parts.push(signedCents(a.cents))
  return parts.join(' · ')
}

/** The attempts (or sessions) behind a number, newest first: when, what, the result and who called it. */
export function BehindSheet({ behind, onClose }: { behind: Behind; onClose: () => void }) {
  const attempts = [...(behind.attempts ?? [])].sort((a, b) => b.time - a.time)
  const sessions = [...(behind.sessions ?? [])].sort((a, b) => b.date.localeCompare(a.date))
  const empty = !attempts.length && !sessions.length
  return (
    <Sheet label={behind.title} onClose={onClose}>
      <div className="flex flex-col gap-2 px-4 pt-3 pb-4">
        {behind.note && <p className="text-base text-muted">{behind.note}</p>}
        {empty && <p className="text-base">Nothing saved behind this yet.</p>}
        <ul className="flex flex-col">
          {attempts.map((a, i) => {
            const r = RESULT[a.result]
            return (
              <li
                key={a.id ?? i}
                className="flex flex-col gap-0.5 border-b border-line py-2.5 last:border-b-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-semibold">
                    <ChartText text={a.item || drillName(a.exercise)} />
                  </span>
                  <span className="shrink-0 font-extrabold tabular-nums">{measure(a)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
                  <span className="inline-flex items-center gap-1 font-semibold text-ink">
                    <span aria-hidden>{r.glyph}</span>
                    {r.word}
                  </span>
                  <span>· {SOURCE[a.source]}</span>
                  <span>
                    · {day(localDate(a.time))}, {time(a.time)}
                  </span>
                  {a.item && <span>· {drillName(a.exercise, a.item)}</span>}
                </div>
              </li>
            )
          })}
          {sessions.map((s, i) => (
            <li
              key={i}
              className="flex items-baseline justify-between gap-3 border-b border-line py-2.5 last:border-b-0"
            >
              <span className="font-semibold">{day(s.date)}</span>
              <span>
                <span className="font-extrabold tabular-nums">{Math.round(s.minutes)} min</span>
                <span className="text-muted"> of a {s.length}-minute session</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
