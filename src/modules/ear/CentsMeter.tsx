import { IN_TUNE_CENTS } from '../../audio/check'

/** Needle from −50¢ to +50¢ with the in-tune band shaded, and the reading in words. */
export function CentsMeter({ cents, idle }: { cents: number | null; idle: string }) {
  const c = cents === null ? null : Math.max(-50, Math.min(50, cents))
  const words =
    cents === null
      ? idle
      : Math.abs(cents) <= IN_TUNE_CENTS
        ? `In tune (${Math.round(Math.abs(cents))}¢ ${cents < 0 ? 'flat' : 'sharp'})`
        : `${Math.round(Math.abs(cents))}¢ ${cents < 0 ? 'flat' : 'sharp'}`
  return (
    <div className="flex flex-col gap-1">
      <svg viewBox="-50 0 100 14" className="h-10 w-full max-w-md" aria-hidden>
        <rect x={-50} y={3} width={100} height={8} className="fill-line" />
        <rect
          x={-IN_TUNE_CENTS}
          y={3}
          width={2 * IN_TUNE_CENTS}
          height={8}
          className="fill-muted"
          opacity={0.5}
        />
        <line x1={0} x2={0} y1={0} y2={14} className="stroke-ink" strokeWidth={0.4} />
        {c !== null && <rect x={c - 0.9} y={0} width={1.8} height={14} className="fill-accent" />}
      </svg>
      <p className="text-lg tabular-nums" aria-live="polite">
        {words}
      </p>
    </div>
  )
}
