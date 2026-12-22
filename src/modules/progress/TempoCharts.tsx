import type { Attempt } from '../../data/db'
import { dayNumber, localDate } from '../../practice/calendar'
import { drillName } from '../../practice/drills'
import { TEMPO_TARGETS, tempoHistory } from '../../practice/progress'
import type { Behind } from './BehindSheet'
import { day, pressKeys, shortDay } from './format'
import { Reading } from './parts'

const W = 320
const H = 150
const L = 34
const R = 14
const T = 16
const B = 24
/** Half a dot's tap target: about 44 px across on a phone. */
const HIT = 19

/** One drill's best clean tempo each day as a line, under its target (a dashed rule); each day opens its reps. */
function TempoChart(props: {
  exercise: string
  target: number
  attempts: Attempt[]
  open: (b: Behind) => void
}) {
  const { exercise, target, attempts, open } = props
  const name = drillName(exercise)
  const days = tempoHistory(attempts, exercise)
  const last = days.at(-1)
  if (!last)
    return (
      <figure className="flex flex-col gap-1">
        <figcaption className="font-extrabold">{name}</figcaption>
        <p className="text-base text-muted">
          No clean reps yet: the first clean rep at any tempo starts this line.
        </p>
      </figure>
    )
  const bpms = days.map((d) => d.bpm)
  const step = Math.max(...bpms, target) - Math.min(...bpms, target) > 50 ? 20 : 10
  const lo = Math.floor((Math.min(...bpms, target) - 4) / step) * step
  const hi = Math.ceil((Math.max(...bpms, target) + 4) / step) * step
  const first = dayNumber(days[0]!.date)
  const span = dayNumber(last.date) - first
  const x = (date: string) => (span ? L + ((dayNumber(date) - first) / span) * (W - L - R) : (L + W - R) / 2)
  const y = (bpm: number) => T + ((hi - bpm) / (hi - lo)) * (H - T - B)
  const ticks = Array.from({ length: (hi - lo) / step + 1 }, (_, i) => lo + i * step)
  const gap = target - last.bpm
  // The latest bpm sits above its dot, or below it where it would meet the target's label.
  const [yLast, yTarget] = [y(last.bpm), y(target)]
  const labelY = yLast > yTarget - 4 && yLast < yTarget + 14 ? yLast + 18 : yLast - 10
  return (
    <figure className="flex flex-col gap-1">
      <figcaption>
        <span className="font-extrabold">{name}</span>{' '}
        <span className="text-muted">
          {last.bpm} bpm on {shortDay(last.date)},{' '}
          {gap > 0 ? `${gap} under the target of ${target}` : `at or over the target of ${target}`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="group"
        aria-label={`${name}: best clean tempo each day, ${days.length} days, target ${target} bpm`}
        className="w-full max-w-[26rem] select-none"
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} stroke="var(--color-line)" strokeWidth={1} />
            <text
              x={L - 6}
              y={y(t)}
              textAnchor="end"
              dominantBaseline="central"
              fontSize={11}
              fill="var(--color-muted)"
              className="tabular-nums"
            >
              {t}
            </text>
          </g>
        ))}
        <line
          x1={L}
          x2={W - R}
          y1={y(target)}
          y2={y(target)}
          stroke="var(--color-muted)"
          strokeWidth={1.5}
          strokeDasharray="6 4"
        />
        <text
          x={W - R}
          y={y(target) - 5}
          textAnchor="end"
          fontSize={11}
          fontWeight={600}
          fill="var(--color-muted)"
        >
          Target {target}
        </text>
        <polyline
          points={days.map((d) => `${x(d.date)},${y(d.bpm)}`).join(' ')}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={2}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {days.map((d, i) => {
          const latest = d === last
          // Only this box takes taps: it reaches halfway to the neighbours, so a tap on a dot opens that dot's day.
          const cx = x(d.date)
          const x0 = Math.max(cx - HIT, i ? (x(days[i - 1]!.date) + cx) / 2 : -Infinity)
          const x1 = Math.min(cx + HIT, i < days.length - 1 ? (x(days[i + 1]!.date) + cx) / 2 : Infinity)
          const r = latest ? 6 : 4
          const said = `${day(d.date)}: best clean ${d.bpm} bpm`
          const go = () =>
            open({
              title: `${name}, ${day(d.date)}`,
              note: `That day's reps; the best clean one was ${d.bpm} bpm.`,
              attempts: attempts.filter(
                (a) => a.exercise.startsWith(exercise) && a.bpm !== undefined && localDate(a.time) === d.date,
              ),
            })
          return (
            <g
              key={d.date}
              role="button"
              tabIndex={0}
              aria-label={said}
              onClick={go}
              onKeyDown={pressKeys(go)}
              className="group cursor-pointer outline-none"
            >
              <title>{said}</title>
              <rect x={x0} y={y(d.bpm) - HIT} width={x1 - x0} height={2 * HIT} fill="transparent" />
              {/* No paper halo: it would cut the line into dashes, like the target's. */}
              <g className="pointer-events-none">
                <circle cx={cx} cy={y(d.bpm)} r={r} fill="var(--color-ink)" />
                <circle
                  cx={cx}
                  cy={y(d.bpm)}
                  r={r + 4}
                  fill="none"
                  strokeWidth={2}
                  className="stroke-transparent group-hover:stroke-rule group-focus-visible:stroke-ink"
                />
              </g>
            </g>
          )
        })}
        <text
          x={x(last.date)}
          y={labelY}
          textAnchor={span ? 'end' : 'middle'}
          fontSize={12}
          fontWeight={800}
          fill="var(--color-ink)"
          stroke="var(--color-bg)"
          strokeWidth={3}
          paintOrder="stroke"
          className="pointer-events-none tabular-nums"
          aria-hidden
        >
          {last.bpm}
        </text>
        {[days[0]!, last].map((d, i) => (
          <text
            key={i}
            x={x(d.date)}
            y={H - 6}
            textAnchor={span ? (i ? 'end' : 'start') : 'middle'}
            fontSize={11}
            fill="var(--color-muted)"
          >
            {shortDay(d.date)}
          </text>
        ))}
      </svg>
    </figure>
  )
}

/** Tempo history of each laddered drill against its target, as small multiples. */
export function TempoCharts({ attempts, open }: { attempts: Attempt[]; open: (b: Behind) => void }) {
  const drills = Object.entries(TEMPO_TARGETS)
  const latest = drills.flatMap(([e, target]) => {
    const last = tempoHistory(attempts, e).at(-1)
    return last ? [`${drillName(e)} ${last.bpm} of ${target}`] : []
  })
  return (
    <>
      <Reading>
        {latest.length
          ? `Latest best clean tempo in bpm: ${latest.join(' · ')}.`
          : 'Play clean reps of constant motion, the gap click or call and response to start these lines.'}
      </Reading>
      {latest.length > 0 && (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {drills.map(([e, target]) => (
            <TempoChart key={e} exercise={e} target={target} attempts={attempts} open={open} />
          ))}
        </div>
      )}
    </>
  )
}
