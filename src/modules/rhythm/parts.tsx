import { useId } from 'react'
import { Link } from 'react-router'
import { groupStarts, type Click } from '../../audio/metronome'
import { histogram, median, summarize } from '../../audio/timing'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { Readout } from '../../ui/Verdict'
import { clampBpm } from './store'

/**
 * Start and stop. Secondary by default; the page's main action passes `variant="primary"` and its keycap stands in
 * for the play icon.
 */
export function PlayButton({
  playing,
  onClick,
  variant = 'secondary',
  size = 'md',
  kbd = ' ',
  disabled,
  className = '',
}: {
  playing: boolean
  onClick: () => void
  variant?: 'primary' | 'secondary'
  size?: 'md' | 'lg'
  /** The key or pedal that also does it. */
  kbd?: string
  disabled?: boolean
  className?: string
}) {
  return (
    <Button
      variant={variant}
      disabled={disabled}
      size={size}
      kbd={kbd}
      icon={variant === 'primary' ? undefined : <Icon name={playing ? 'stop' : 'play'} />}
      onClick={onClick}
      className={`min-w-36 ${className}`}
    >
      {playing ? 'Stop' : 'Start'}
    </Button>
  )
}

/**
 * Tempo in one row: −5 −1, the bpm, +1 +5, and a slider under it (↑ and ↓ keys step by 1 where bound). Where the row
 * doesn't fit (a 320 px phone, a landscape column), the bpm goes above its four buttons.
 */
export function BpmControl({
  bpm,
  onChange,
  size = 'md',
}: {
  bpm: number
  onChange: (bpm: number) => void
  size?: 'md' | 'lg'
}) {
  const step = (d: number) => (
    <Button
      key={d}
      aria-label={`${d > 0 ? '+' : ''}${d} bpm`}
      className="w-12 shrink-0 px-0"
      onClick={() => onChange(clampBpm(bpm + d))}
    >
      {d > 0 ? `+${d}` : `−${-d}`}
    </Button>
  )
  return (
    <div
      role="group"
      aria-label="Tempo"
      className={`@container flex max-w-full flex-col gap-2 ${size === 'lg' ? 'w-full max-w-lg' : 'w-[20.5rem]'}`}
    >
      <div
        className={`flex items-center justify-center gap-2 ${size === 'lg' ? '@max-[23rem]:flex-wrap' : '@max-[20.5rem]:flex-wrap'}`}
      >
        {[-5, -1].map(step)}
        <Readout
          value={bpm}
          unit="bpm"
          size={size}
          className={`flex-1 justify-center ${size === 'lg' ? 'min-w-[9em] @max-[23rem]:order-first @max-[23rem]:basis-full' : 'min-w-[6.5em] @max-[20.5rem]:order-first @max-[20.5rem]:basis-full'}`}
        />
        {[1, 5].map(step)}
      </div>
      <input
        type="range"
        aria-label="Tempo in bpm"
        min={30}
        max={300}
        value={bpm}
        onChange={(e) => onChange(clampBpm(Number(e.target.value)))}
        className="h-11 w-full"
      />
    </div>
  )
}

/**
 * One box per beat, numbered. The beat heard now is filled, heavier and taller; an accented beat (beat 1, or the
 * first of each group) has a heavier box and a wider gap before it; silent beats are dashed.
 */
export function BeatLights({
  beats,
  click,
  accent,
  silent,
  groups,
  size = 'md',
}: {
  beats: number
  click: Pick<Click, 'beat'> | null
  accent: boolean
  silent: (beat: number) => boolean
  /** Beats grouped for the accents (6/8 as [3, 3]). */
  groups?: readonly number[]
  size?: 'md' | 'lg'
}) {
  const lg = size === 'lg'
  const starts = groupStarts({ groups })
  return (
    <div className={`flex items-end ${lg ? 'h-20 w-full max-w-lg gap-2' : 'h-12 gap-1.5'}`} aria-hidden>
      {Array.from({ length: beats }, (_, b) => {
        const look =
          click?.beat === b
            ? `border-[3px] border-ink bg-ink text-bg ${lg ? 'h-20' : 'h-12'}`
            : `${lg ? 'h-14' : 'h-9'} ${silent(b) ? 'border border-dashed border-rule text-muted' : accent && starts.includes(b) ? 'border-[2.5px] border-ink' : 'border border-ink'}`
        return (
          <span
            key={b}
            className={`grid place-items-center rounded-sm font-extrabold tabular-nums ${lg ? 'max-w-20 min-w-0 flex-1 text-2xl' : 'w-9 text-base'} ${groups && b > 0 && starts.includes(b) ? (lg ? 'ml-3' : 'ml-2') : ''} ${look}`}
          >
            {b + 1}
          </span>
        )
      })}
    </div>
  )
}

/** The way to the calibration, on its own line so a finger gets 44 px. */
export const CalibrateLink = () => (
  <Link
    to="/rhythm?tab=calibrate"
    className="inline-flex min-h-11 items-center self-start text-base font-semibold text-ink underline"
  >
    Calibrate
  </Link>
)

const clampMs = (ms: number) => Math.max(-100, Math.min(100, ms))

/** Recent hits against the ±30 ms band, with the average, spread and on-time count in words. */
export function TimingStrip({
  offsets,
  calibrated,
  onClear,
}: {
  offsets: number[]
  calibrated: boolean
  onClear: () => void
}) {
  const hatch = useId()
  const s = summarize(offsets)
  const recent = offsets.slice(-24)
  const ms = (x: number) => Math.round(Math.abs(x))
  return (
    <Panel title="Your timing">
      <div className="flex flex-col">
        <p className="text-base text-muted">
          Use headphones or an audio interface, so the mic hears your guitar and not the click.
          {!calibrated && " Latency isn't calibrated yet, so hits may read late."}
        </p>
        {!calibrated && <CalibrateLink />}
      </div>
      <svg viewBox="-100 0 200 24" preserveAspectRatio="none" className="h-14 w-full" aria-hidden>
        <defs>
          <pattern
            id={hatch}
            width={3}
            height={3}
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1={0} x2={0} y1={0} y2={3} stroke="var(--color-hatch)" strokeWidth={0.6} />
          </pattern>
        </defs>
        <rect x={-30} y={3} width={60} height={18} fill={`url(#${hatch})`} />
        <line
          x1={-100}
          x2={100}
          y1={21}
          y2={21}
          className="stroke-ink"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={0}
          x2={0}
          y1={0}
          y2={24}
          className="stroke-ink"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
        {recent.map((x, i) => {
          const last = i === recent.length - 1
          return (
            <rect
              key={i}
              x={clampMs(x) - (last ? 1.25 : 0.6)}
              y={last ? 0 : 5}
              width={last ? 2.5 : 1.2}
              height={last ? 24 : 16}
              className="fill-ink"
              opacity={last ? 1 : 0.25 + (0.6 * (i + 1)) / recent.length}
            />
          )
        })}
      </svg>
      <div className="flex justify-between gap-2 text-sm text-muted">
        <span>Early (100 ms)</span>
        <span className="text-center">On the click (±30 ms)</span>
        <span className="text-right">Late (100 ms)</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg tabular-nums">
          {offsets.length === 0 ? (
            'Play along: each pick attack shows up here.'
          ) : (
            <>
              <b className="font-extrabold">
                {s.onTime} of {offsets.length}
              </b>{' '}
              on time · average {ms(s.mean)} ms {s.mean < 0 ? 'early' : 'late'} · spread {ms(s.spread)} ms
            </>
          )}
        </p>
        {offsets.length > 0 && (
          <Button size="sm" onClick={onClear}>
            Clear hits
          </Button>
        )}
      </div>
    </Panel>
  )
}

/** Where a signed ms offset sits on the ±100 ms scale, as a CSS left. */
const at = (ms: number) => `${(clampMs(ms) + 100) / 2}%`

/**
 * This visit's hits as a histogram in 10 ms bins: rushing on the left, dragging on the right, the ±30 ms band hatched,
 * the median as a needle, and the bar holding the latest hit in heavy ink (where you are), so it also does the live
 * strip's job. Without a calibrated latency the mic can't tell a late hit from the round trip, so it says that instead.
 */
export function RushDrag({
  offsets,
  calibrated,
  onClear,
}: {
  offsets: number[]
  calibrated: boolean
  onClear: () => void
}) {
  const bins = histogram(offsets)
  const top = Math.max(1, ...bins)
  const s = summarize(offsets)
  const mid = offsets.length ? Math.round(median(offsets)) : 0
  const last = offsets.at(-1) ?? 0
  const latest = histogram([last]).indexOf(1)
  const words = (ms: number) =>
    ms === 0 ? 'on the click' : `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`
  return (
    <Panel title="Rush and drag this visit">
      {!calibrated ? (
        <div className="flex flex-col">
          <p className="text-base text-muted">
            Calibrate the latency first: until then the mic can&rsquo;t tell a late hit from the trip the
            sound takes through this device.
          </p>
          <CalibrateLink />
        </div>
      ) : (
        <>
          <p className="text-base text-muted">
            {offsets.length === 0 &&
              'Play along with the mic on: every pick attack on this page lands here. '}
            Use headphones or an audio interface, so the mic hears your guitar and not the click.
          </p>
          {offsets.length > 0 && (
            <>
              <div className="relative h-28" aria-hidden>
                <span
                  className="hatch absolute inset-y-0 border-x border-rule"
                  style={{ left: at(-30), right: at(-30) }}
                />
                {bins.map(
                  (c, i) =>
                    c > 0 && (
                      <span
                        key={i}
                        className={`absolute bottom-0 border-b-0 border-ink bg-bg ${i === latest ? 'border-[3px]' : 'border'}`}
                        style={{ left: `${i * 5 + 0.75}%`, width: '3.5%', height: `${(c / top) * 92}%` }}
                      />
                    ),
                )}
                <span className="absolute inset-x-0 bottom-0 h-px bg-ink" />
                <span className="absolute inset-y-0 left-1/2 border-l border-dashed border-ink" />
                <span
                  className="absolute inset-y-0 w-[3px] -translate-x-1/2 bg-ink motion-safe:transition-[left] motion-safe:duration-150 motion-safe:ease-out"
                  style={{ left: at(mid) }}
                />
              </div>
              <div className="grid grid-cols-3 gap-2 text-sm text-muted">
                <span>Rushing 100 ms</span>
                <span className="text-center">±30 ms</span>
                <span className="text-right">Dragging 100 ms</span>
              </div>
              <p className="flex flex-wrap gap-x-5 gap-y-1 text-base">
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-5 w-[3px] bg-ink" /> median {words(mid)}
                </span>
                <span className="flex items-center gap-2">
                  <span aria-hidden className="h-4 w-3.5 border-[3px] border-b-0 border-ink" /> last hit{' '}
                  {words(Math.round(last))}
                </span>
              </p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-lg tabular-nums">
                  <b className="font-extrabold">
                    {s.onTime} of {offsets.length}
                  </b>{' '}
                  within ±30 ms · {s.early} early, {s.late} late
                </p>
                <Button size="sm" onClick={onClear}>
                  Clear this visit
                </Button>
              </div>
            </>
          )}
        </>
      )}
    </Panel>
  )
}
