import { Link } from 'react-router'
import type { Click } from '../../audio/metronome'
import { summarize } from '../../audio/timing'
import { Panel } from '../../ui/Field'
import { clampBpm } from './store'

export const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

export function PlayButton({ playing, onClick }: { playing: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`${button} min-w-32 text-lg`} onClick={onClick}>
      {playing ? 'Stop' : 'Start'} <span className="text-sm text-muted">(Space)</span>
    </button>
  )
}

/** Tempo: big number, a slider, and ±1 / ±5 steps (↑ and ↓ keys step by 1). */
export function BpmControl({ bpm, onChange }: { bpm: number; onChange: (bpm: number) => void }) {
  const step = (d: number) => onChange(clampBpm(bpm + d))
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[-5, -1].map((d) => (
        <button key={d} type="button" className={button} onClick={() => step(d)} aria-label={`${d} bpm`}>
          {d}
        </button>
      ))}
      <label className="flex flex-col items-center text-sm text-muted">
        <span className="text-4xl font-semibold text-ink tabular-nums">{bpm}</span>
        bpm
        <input
          type="range"
          min={30}
          max={300}
          value={bpm}
          onChange={(e) => onChange(clampBpm(Number(e.target.value)))}
          className="w-48 accent-[var(--color-accent)]"
        />
      </label>
      {[1, 5].map((d) => (
        <button key={d} type="button" className={button} onClick={() => step(d)} aria-label={`+${d} bpm`}>
          +{d}
        </button>
      ))}
    </div>
  )
}

/** One light per beat; the accent is larger, silent beats are rings, the heard beat is filled. */
export function BeatLights({
  beats,
  click,
  accent,
  silent,
}: {
  beats: number
  click: Click | null
  accent: boolean
  silent: (beat: number) => boolean
}) {
  return (
    <div className="flex items-center gap-3" aria-hidden>
      {Array.from({ length: beats }, (_, b) => {
        const on = click?.beat === b
        const size = accent && b === 0 ? 'size-10' : 'size-8'
        const fill = on ? 'bg-accent border-accent' : silent(b) ? 'border-muted' : 'border-line bg-line'
        return <span key={b} className={`${size} rounded-full border-2 ${fill}`} />
      })}
    </div>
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
            <Link to="/rhythm?tab=calibrate" className="text-accent underline">
              Calibrate
            </Link>
          </>
        )}
      </p>
      <svg viewBox="-100 0 200 24" className="h-14 w-full" aria-hidden>
        <rect x={-30} y={2} width={60} height={20} className="fill-line" />
        <line x1={0} x2={0} y1={0} y2={24} className="stroke-muted" strokeWidth={0.5} />
        {recent.map((x, i) => (
          <rect
            key={i}
            x={clampMs(x) - 0.75}
            y={4}
            width={1.5}
            height={16}
            className={i === recent.length - 1 ? 'fill-accent' : 'fill-ink'}
            opacity={0.3 + (0.7 * (i + 1)) / recent.length}
          />
        ))}
      </svg>
      <div className="flex justify-between text-sm text-muted">
        <span>Early (100 ms)</span>
        <span>On the click (±30 ms band)</span>
        <span>Late (100 ms)</span>
      </div>
      <p className="text-lg tabular-nums">
        {offsets.length === 0
          ? 'Play along: each pick attack shows up here.'
          : `${s.onTime} of ${offsets.length} on time · average ${ms(s.mean)} ms ${s.mean < 0 ? 'early' : 'late'} · spread ${ms(s.spread)} ms`}
      </p>
      {offsets.length > 0 && (
        <div>
          <button type="button" className={button} onClick={onClear}>
            Clear
          </button>
        </div>
      )}
    </Panel>
  )
}
