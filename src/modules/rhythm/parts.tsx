import { useId, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { Click } from '../../audio/metronome'
import { summarize } from '../../audio/timing'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { Readout } from '../../ui/Verdict'
import { clampBpm } from './store'

export const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

/** Start and stop. Secondary by default; the page's main action passes `variant="primary"`. */
export function PlayButton({
  playing,
  onClick,
  variant = 'secondary',
  size = 'md',
  kbd = ' ',
  className = '',
}: {
  playing: boolean
  onClick: () => void
  variant?: 'primary' | 'secondary'
  size?: 'md' | 'lg'
  /** The key or pedal that also does it. */
  kbd?: string
  className?: string
}) {
  return (
    <Button
      variant={variant}
      size={size}
      kbd={kbd}
      icon={<Icon name={playing ? 'stop' : 'play'} />}
      onClick={onClick}
      className={`min-w-36 ${className}`}
    >
      {playing ? 'Stop' : 'Start'}
    </Button>
  )
}

/** Tempo in one row: −5 −1, the bpm, +1 +5, and a slider under it (↑ and ↓ keys step by 1 where bound). */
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
    <div role="group" aria-label="Tempo" className="flex max-w-full flex-col gap-2">
      <div className="flex items-center gap-2">
        {[-5, -1].map(step)}
        <Readout
          value={bpm}
          unit="bpm"
          size={size}
          className={`flex-1 justify-center ${size === 'lg' ? 'min-w-[9em]' : 'min-w-[6.5em]'}`}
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
        className="h-11 w-full accent-[var(--color-ink)]"
      />
    </div>
  )
}

/**
 * One box per beat, numbered. The beat heard now is filled, heavier and taller; an accented beat 1 has a heavier
 * box; silent beats are dashed.
 */
export function BeatLights({
  beats,
  click,
  accent,
  silent,
  size = 'md',
}: {
  beats: number
  click: Pick<Click, 'beat'> | null
  accent: boolean
  silent: (beat: number) => boolean
  size?: 'md' | 'lg'
}) {
  const lg = size === 'lg'
  return (
    <div className={`flex items-end ${lg ? 'h-20 w-full max-w-lg gap-2' : 'h-12 gap-1.5'}`} aria-hidden>
      {Array.from({ length: beats }, (_, b) => {
        const look =
          click?.beat === b
            ? `border-[3px] border-ink bg-ink text-bg ${lg ? 'h-20' : 'h-12'}`
            : `${lg ? 'h-14' : 'h-9'} ${silent(b) ? 'border border-dashed border-rule text-muted' : accent && b === 0 ? 'border-[2.5px] border-ink' : 'border border-ink'}`
        return (
          <span
            key={b}
            className={`grid place-items-center rounded-sm font-extrabold tabular-nums ${lg ? 'max-w-20 min-w-0 flex-1 text-2xl' : 'w-9 text-base'} ${look}`}
          >
            {b + 1}
          </span>
        )
      })}
    </div>
  )
}

/** Options folded under a ruled title, below the task. */
export function Options({ title = 'Options', children }: { title?: string; children: ReactNode }) {
  return (
    <details className="group border-t border-ink pt-1">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-lg font-extrabold [&::-webkit-details-marker]:hidden">
        <Icon name="chevron-down" className="motion-safe:transition-transform group-open:rotate-180" />
        {title}
      </summary>
      <div className="flex flex-col gap-4 pt-3 pb-2">{children}</div>
    </details>
  )
}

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
      <p className="text-base text-muted">
        Use headphones or an audio interface, so the mic hears your guitar and not the click.
        {!calibrated && (
          <>
            {' '}
            Latency isn't calibrated yet, so hits may read late.{' '}
            <Link to="/rhythm?tab=calibrate" className="font-semibold text-ink underline">
              Calibrate
            </Link>
          </>
        )}
      </p>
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
        <line x1={-100} x2={100} y1={21} y2={21} className="stroke-ink" strokeWidth={0.5} />
        <line x1={0} x2={0} y1={0} y2={24} className="stroke-ink" strokeWidth={0.6} />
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
            Clear
          </Button>
        )}
      </div>
    </Panel>
  )
}
