import { useId } from 'react'
import { median, ON_TIME_MS, summarize } from '../../audio/timing'
import type { Attempt } from '../../data/db'
import { histogram, timingAttempts } from '../../practice/progress'
import type { Behind } from './BehindSheet'
import { pct, shortDay, signedMs } from './format'
import { HatchPattern, Num, Reading } from './parts'

const WEEKS = 8
const BIN = 10
const EDGE = 60
const BINS = 2 * (EDGE / BIN + 1)
const W = 140
const H = 44
/** Room under each histogram for the first one's axis labels, so every week's figure is the same height. */
const AXIS = 12

const late = (ms: number) =>
  ms > 0 ? `${Math.round(ms)} ms late` : ms < 0 ? `${Math.round(-ms)} ms early` : 'on the beat'

/**
 * Timing by Monday week: for each of the last 8 weeks a small histogram of the reps' offsets (groove reps and solo
 * takes), early on the left, late on the right, in 10 ms bins with the ±30 ms band hatched; all weeks share one
 * scale. Leading weeks with no reps are left out; the first histogram labels the band's edges, and this week is marked.
 * Each week's figure opens its reps.
 */
export function TimingWeeks(props: { attempts: Attempt[]; today: string; open: (b: Behind) => void }) {
  const hatch = useId()
  const all = timingAttempts(props.attempts, WEEKS, props.today).map((w) => {
    const ms = w.attempts.map((a) => a.ms!)
    return { ...w, ms, bins: histogram(ms, BIN, EDGE) }
  })
  // From the first week with reps; with none, slice(-1) leaves an empty week and the reading below says so.
  const weeks = all.slice(all.findIndex((w) => w.ms.length))
  const thisWeek = all.at(-1)!.week
  const top = Math.max(1, ...weeks.flatMap((w) => w.bins))
  const latest = weeks.findLast((w) => w.ms.length)
  if (!latest)
    return (
      <Reading>
        Calibrate the latency (Rhythm, Calibrate), then play groove reps or solo takes to start these.
      </Reading>
    )
  const on = (ms: number[]) => summarize(ms).onTime / ms.length
  const zone = (ON_TIME_MS / BIN) * (W / BINS)
  return (
    <>
      <Reading>
        {latest.week === thisWeek ? 'This week' : `The week of ${shortDay(latest.week)}`}: median{' '}
        {late(median(latest.ms))}, {pct(on(latest.ms))} of {latest.ms.length} within ±{ON_TIME_MS} ms.
      </Reading>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4">
        {weeks.map((w, i) => {
          const s = summarize(w.ms)
          const said = w.ms.length
            ? `Week of ${shortDay(w.week)}: ${w.ms.length} reps, ${s.onTime} within ±${ON_TIME_MS} ms, ${s.early} early, ${s.late} late`
            : `Week of ${shortDay(w.week)}: no timed reps`
          return (
            <li key={w.week} className="flex flex-col gap-1">
              {w.week === thisWeek ? (
                <span className="text-sm font-extrabold">This week</span>
              ) : (
                <span className="text-sm font-semibold text-muted">{shortDay(w.week)}</span>
              )}
              <svg viewBox={`0 0 ${W} ${H + AXIS}`} role="img" aria-label={said} className="w-full max-w-48">
                <defs>
                  <HatchPattern id={hatch} />
                </defs>
                <rect x={W / 2 - zone} y={0} width={2 * zone} height={H - 2} fill={`url(#${hatch})`} />
                {w.bins.map((c, i) =>
                  c ? (
                    <rect
                      key={i}
                      x={(i * W) / BINS + 1}
                      y={H - 2 - ((H - 4) * c) / top}
                      width={W / BINS - 2}
                      height={((H - 4) * c) / top}
                      fill="var(--color-ink)"
                    />
                  ) : null,
                )}
                <line x1={0} x2={W} y1={H - 1.5} y2={H - 1.5} stroke="var(--color-rule)" strokeWidth={1} />
                <line x1={W / 2} x2={W / 2} y1={0} y2={H} stroke="var(--color-ink)" strokeWidth={1} />
                {i === 0 &&
                  (
                    [
                      [0, 'start', 'early'],
                      [W / 2 - zone, 'middle', `−${ON_TIME_MS}`],
                      [W / 2 + zone, 'middle', `+${ON_TIME_MS}`],
                      [W, 'end', 'late'],
                    ] as const
                  ).map(([x, anchor, text]) => (
                    <text
                      key={text}
                      x={x}
                      y={H + AXIS - 2}
                      textAnchor={anchor}
                      fontSize={9}
                      fill="var(--color-muted)"
                    >
                      {text}
                    </text>
                  ))}
              </svg>
              {/* -my-2.5: the figure keeps its 44 px tap area without spreading the rows. */}
              {w.ms.length ? (
                <span className="-my-2.5 -ml-1.5 flex items-center">
                  <Num
                    label={`${pct(on(w.ms))} within ±${ON_TIME_MS} ms, week of ${shortDay(w.week)}: ${w.ms.length} reps, ${s.early} early, ${s.late} late. Show them`}
                    onClick={() =>
                      props.open({
                        title: `Timing, week of ${shortDay(w.week)}`,
                        note: `${s.onTime} of ${w.ms.length} within ±${ON_TIME_MS} ms; median ${signedMs(median(w.ms))} (− early, + late).`,
                        attempts: w.attempts,
                      })
                    }
                  >
                    {pct(on(w.ms))}
                  </Num>
                  <span className="text-sm text-muted tabular-nums">of {w.ms.length}</span>
                </span>
              ) : (
                <span className="text-sm text-muted">No timed reps</span>
              )}
            </li>
          )
        })}
      </ul>
      <p className="text-sm text-muted">
        Each bar is 10 ms of offsets from the beat: early to the left of the centre line, late to the right,
        beyond 60 ms in the end bars. The hatched band is ±{ON_TIME_MS} ms; the figure under each week is the
        share inside it, and opens that week's reps.
      </p>
    </>
  )
}
