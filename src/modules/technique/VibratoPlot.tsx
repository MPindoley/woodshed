import type { PitchPoint } from '../../audio/dsp/track'
import type { Vibrato, VibratoTarget } from '../../audio/dsp/vibrato'
import { median } from '../../audio/timing'
import { Readout } from '../../ui/Verdict'

/** Seconds of pitch the plot shows. */
export const PLOT_SEC = 2

/**
 * The last 2 seconds of pitch as a line, in cents around the note's centre. The target width is hatched: the peaks
 * should reach into the bands above and below. Rate and width read out against the target, beside the plot from
 * `md` up so the grade buttons stay above the fold.
 */
export function VibratoPlot({
  track,
  result,
  target,
}: {
  track: PitchPoint[]
  result: Vibrato | null
  target: VibratoTarget
}) {
  const range = target.width[1] * 0.75
  const y = (c: number) => 50 - (Math.max(-range, Math.min(range, c)) / range) * 50
  const centre = track.length ? 100 * median(track.map((p) => p.pitch)) : 0
  const end = track.at(-1)?.t ?? 0
  const points = track
    .map((p) => `${(100 * (p.t - end + PLOT_SEC)) / PLOT_SEC},${y(100 * p.pitch - centre)}`)
    .join(' ')
  const band = (from: number, to: number) => ({ top: `${y(to)}%`, bottom: `${100 - y(from)}%` })
  const [lo, hi] = target.width.map((w) => w / 2) as [number, number]
  const on = (v: number, [a, b]: readonly [number, number]) => v >= a && v <= b
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:gap-10">
      <div className="relative h-44 border-y border-rule short:h-32 md:flex-1" aria-hidden>
        <span className="hatch absolute inset-x-0" style={band(lo, hi)} />
        <span className="hatch absolute inset-x-0" style={band(-hi, -lo)} />
        <span className="absolute inset-x-0 top-1/2 h-px bg-line" />
        <span className="absolute top-0 left-1 text-xs text-muted tabular-nums">+{Math.round(range)}¢</span>
        <span className="absolute bottom-0 left-1 text-xs text-muted tabular-nums">
          −{Math.round(range)}¢
        </span>
        {track.length > 1 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full">
            <polyline
              points={points}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        )}
      </div>
      <div
        className="flex flex-wrap gap-x-10 gap-y-3 md:flex-col md:flex-nowrap md:gap-y-4"
        role="group"
        aria-label="Vibrato reading"
      >
        {(
          [
            [
              'Rate',
              result && result.rate.toFixed(1),
              'Hz',
              target.rate,
              result && on(result.rate, target.rate),
            ],
            [
              'Width',
              result && Math.round(result.width),
              '¢',
              target.width,
              result && on(result.width, target.width),
            ],
          ] as const
        ).map(([label, value, unit, [a, b], ok]) => (
          <div key={label}>
            <p className="text-sm font-semibold text-muted">{label}</p>
            <Readout value={value ?? <span className="font-normal text-muted">–</span>} unit={unit} />
            <p className="text-sm text-muted">
              target {a}–{b} {unit}
              {result && (
                <span className="font-semibold text-ink">{ok ? ' · on target' : ' · off target'}</span>
              )}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
