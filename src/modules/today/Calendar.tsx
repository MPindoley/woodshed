import { calendarGrid, consistency, formatDay } from '../../practice/calendar'
import { Panel } from '../../ui/Field'

/** The last 12 weeks, Monday on top: a ✓ on each day played. It says what happened, never what didn't. */
export function Calendar({ practiced, today }: { practiced: Set<string>; today: string }) {
  const weeks = calendarGrid(today)
  const { last7, last30 } = consistency(practiced, today)
  return (
    <Panel title="Practice calendar">
      <p className="text-lg">
        {last30
          ? `Played ${last7} of the last 7 days · ${last30} of the last 30`
          : 'Your first session starts the calendar.'}
      </p>
      <div className="flex gap-1">
        {weeks.map((week, w) => {
          const first = week.find((d) => d.endsWith('-01')) ?? (w === 0 ? week[0] : undefined)
          return (
            <div key={week[0]} className="flex flex-col gap-1">
              <span className="h-5 text-xs text-muted" aria-hidden>
                {first ? formatDay(first, { month: 'short' }) : ''}
              </span>
              {week.map((d) => {
                if (d > today) return <span key={d} className="size-6" aria-hidden />
                const played = practiced.has(d)
                const label = `${formatDay(d, { weekday: 'short', month: 'short', day: 'numeric' })}${played ? ': played' : ''}`
                return (
                  <span
                    key={d}
                    title={label}
                    className={`flex size-6 items-center justify-center rounded-sm text-sm ${played ? 'bg-accent text-bg' : 'border border-line'} ${d === today ? 'outline-2 outline-offset-1 outline-ink' : ''}`}
                  >
                    <span aria-hidden>{played ? '✓' : ''}</span>
                    <span className="sr-only">{label}</span>
                  </span>
                )
              })}
            </div>
          )
        })}
      </div>
    </Panel>
  )
}
