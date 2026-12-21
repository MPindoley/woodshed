import type { weekReview } from '../../practice/weekly'
import { music } from '../../ui/music'

/**
 * A week's review as plain lines: days and minutes, what improved, what is stuck. It reports, never scolds: an empty
 * list says so plainly. Today shows last week's on Monday; the journal shows one at the head of each week. The
 * suggested focus is shown by `FocusLine`, next to it.
 */
export function WeekReview({ review }: { review: ReturnType<typeof weekReview> }) {
  const { days, minutes, improved, stuck } = review
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg">
        <span className="font-extrabold tabular-nums">{days}</span> {days === 1 ? 'day' : 'days'} played ·{' '}
        <span className="font-extrabold tabular-nums">{minutes}</span> min
      </p>
      <div className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-muted">Improved</h3>
          {improved.length ? (
            <ul className="flex flex-col gap-1 text-base">
              {improved.map((l) => (
                <li key={l.exercise}>{music(l.text)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-base text-muted">Nothing moved enough to call yet.</p>
          )}
        </section>
        <section className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-muted">Stuck</h3>
          {stuck.length ? (
            <ul className="flex flex-col gap-1 text-base">
              {stuck.map((l) => (
                <li key={l.exercise}>{music(l.text)}</li>
              ))}
            </ul>
          ) : (
            <p className="text-base text-muted">Nothing stuck.</p>
          )}
        </section>
      </div>
    </div>
  )
}
