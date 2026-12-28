import type { PracticeSession } from '../../data/db'
import { AREAS, minutesByArea, type MinuteRow } from '../../practice/progress'
import type { Behind } from './BehindSheet'
import { shortDay } from './format'
import { Num, Reading } from './parts'

/** The course's own kinds of work, which no area scores: each has a row once it has minutes. */
const COURSE: { id: MinuteRow; name: string }[] = [
  { id: 'scales', name: 'Scales' },
  { id: 'reading', name: 'Reading' },
  { id: 'lessons', name: 'Lessons' },
]

/** Minutes played per area, from Today's sessions: a hatched bar each, longest to scale; each figure opens its sessions. */
export function Minutes({ sessions, open }: { sessions: PracticeSession[]; open: (b: Behind) => void }) {
  const played = sessions.filter((s) => s.blocks.length)
  const m = minutesByArea(played)
  const total = Object.values(m).reduce((s, x) => s + x, 0)
  if (!total) return <Reading>Minutes add up here as you play Today's sessions.</Reading>
  const rows = [...AREAS, ...COURSE.filter((r) => m[r.id] > 0), { id: 'other' as const, name: 'Other' }]
  const top = Math.max(...Object.values(m))
  const most = rows.filter((r) => r.id !== 'other').sort((a, b) => m[b.id] - m[a.id])[0]!
  const since = played.map((s) => s.date).sort()[0]!
  return (
    <>
      <Reading>
        {Math.round(total)} minutes in {played.length} {played.length === 1 ? 'session' : 'sessions'} since{' '}
        {shortDay(since)}, the most on {most.name.toLowerCase()}.
      </Reading>
      <ul className="flex flex-col">
        {rows.map((r) => (
          <li
            key={r.id}
            className="grid grid-cols-[minmax(6.5rem,10rem)_minmax(0,1fr)_6rem] items-center gap-3"
          >
            <span className="font-semibold">{r.name}</span>
            <div aria-hidden className="relative h-3">
              {m[r.id] > 0 && (
                <span
                  className="hatch absolute inset-y-0 left-0 border border-r-2 border-ink"
                  style={{ width: `${(100 * m[r.id]) / top}%` }}
                />
              )}
            </div>
            <span className="text-right">
              {m[r.id] > 0 ? (
                <Num
                  label={`${r.name}: ${Math.round(m[r.id])} min. Show the sessions`}
                  onClick={() =>
                    open({
                      title: `${r.name}: ${Math.round(m[r.id])} min`,
                      note: 'The sessions that played it.',
                      sessions: played.flatMap((s) => {
                        const minutes = minutesByArea([s])[r.id]
                        return minutes ? [{ date: s.date, minutes, length: s.length }] : []
                      }),
                    })
                  }
                >
                  {Math.round(m[r.id])} min
                </Num>
              ) : (
                <span className="inline-flex min-h-11 items-center px-1.5 font-extrabold text-muted tabular-nums">
                  0 min
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">
        Other: tune, review, create and reflect. Each figure opens the sessions behind it.
      </p>
    </>
  )
}
