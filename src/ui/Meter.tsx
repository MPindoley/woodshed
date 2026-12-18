/**
 * A centre-zero scale for tuning (cents) and timing (ms): labelled ticks, a hatched target zone, a needle, and the
 * signed value in words and numbers, so it never relies on color. `value` null means nothing heard.
 */
export function Meter({
  value,
  range,
  zone,
  unit,
  label,
  words,
  size = 'md',
}: {
  value: number | null
  range: number
  /** Half-width of the target zone (±20¢, ±30 ms). */
  zone: number
  unit: string
  label: string
  /** Words for below, inside and above the zone: ['flat', 'in tune', 'sharp'] or ['early', 'on time', 'late']. */
  words: readonly [string, string, string]
  size?: 'md' | 'lg'
}) {
  const at = (v: number) => `${((Math.max(-range, Math.min(range, v)) + range) / (2 * range)) * 100}%`
  const word = value === null ? '' : value < -zone ? words[0] : value > zone ? words[2] : words[1]
  const shown =
    value === null ? '–' : `${value > 0 ? '+' : value < 0 ? '−' : ''}${Math.abs(Math.round(value))}`
  const ticks = [-range, -range / 2, 0, range / 2, range]
  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={-range}
      aria-valuemax={range}
      aria-valuenow={value ?? 0}
      aria-valuetext={value === null ? 'nothing heard' : `${shown} ${unit}, ${word}`}
      className="flex flex-col gap-2"
    >
      {/* The value sits centred over the scale's 0; the label and the word take the sides. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-baseline gap-3">
        <span className="text-sm font-semibold text-muted">{label}</span>
        <span
          className={`font-extrabold tabular-nums ${size === 'lg' ? 'text-readout' : 'text-3xl leading-none'}`}
        >
          {shown}
          {value !== null && <span className="text-base font-semibold">{unit}</span>}
        </span>
        <span className="text-right text-base font-semibold">{word}</span>
      </div>
      <div className={`relative ${size === 'lg' ? 'h-14' : 'h-10'}`} aria-hidden>
        <span
          className="hatch absolute inset-y-2 border-x border-rule"
          style={{ left: at(-zone), right: `calc(100% - ${at(zone)})` }}
        />
        <span className="absolute inset-x-0 bottom-2 h-px bg-ink" />
        {ticks.map((t) => (
          <span
            key={t}
            className={`absolute bottom-2 w-px -translate-x-1/2 bg-ink ${t === 0 ? 'h-full' : 'h-3'}`}
            style={{ left: at(t) }}
          />
        ))}
        {value !== null && (
          <span
            className="absolute top-0 bottom-0 w-[3px] -translate-x-1/2 bg-ink motion-safe:transition-[left] motion-safe:duration-150 motion-safe:ease-out"
            style={{ left: at(value) }}
          />
        )}
      </div>
      <div className="relative h-4 text-xs text-muted tabular-nums" aria-hidden>
        {ticks.slice(1, -1).map((t) => (
          <span key={t} className="absolute -translate-x-1/2" style={{ left: at(t) }}>
            {t > 0 ? `+${t}` : t < 0 ? `−${-t}` : 0}
          </span>
        ))}
        <span className="absolute left-0">{words[0]}</span>
        <span className="absolute right-0">{words[2]}</span>
      </div>
    </div>
  )
}
