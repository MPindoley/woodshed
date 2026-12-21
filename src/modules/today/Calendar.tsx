import { calendarGrid, consistency, formatDay } from '../../practice/calendar'
import { Check } from '../../ui/Button'
import { Panel } from '../../ui/Field'

const DAYS = ['M', '', 'W', '', 'F', '', 'S']

/**
 * The last 12 weeks, Monday on top: each day played is hatched with a check, today is boxed in heavy ink. It says
 * what happened, never what didn't.
 */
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
      <div
        tabIndex={0}
        role="group"
        aria-label="The last 12 weeks"
        className="relative flex gap-1 overflow-x-auto"
      >
        <div aria-hidden className="flex flex-col gap-1 pr-1 text-xs font-semibold text-muted">
          <span className="h-5" />
          {DAYS.map((d, i) => (
            <span key={i} className="flex h-6 items-center">
              {d}
            </span>
          ))}
        </div>
        {weeks.map((week, w) => {
          const first = week.find((d) => d.endsWith('-01')) ?? (w === 0 ? week[0] : undefined)
          return (
            <div key={week[0]} className="flex flex-col gap-1">
              <span className="h-5 text-xs font-semibold whitespace-nowrap text-muted" aria-hidden>
                {first ? formatDay(first, { month: 'short' }) : ''}
              </span>
              {week.map((d) => {
                if (d > today) return <span key={d} className="size-6" aria-hidden />
                const played = practiced.has(d)
                const label = `${formatDay(d, { weekday: 'short', month: 'short', day: 'numeric' })}${played ? ': played' : ''}${d === today ? ' (today)' : ''}`
                return (
                  <span
                    key={d}
                    title={label}
                    className={`grid size-6 place-items-center rounded-sm ${played ? 'hatch' : ''} ${d === today ? 'border-[2.5px] border-ink' : played ? 'border border-ink' : 'border border-line'}`}
                  >
                    {played && <Check className="size-3.5 rounded-full bg-bg p-px text-ink" />}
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
