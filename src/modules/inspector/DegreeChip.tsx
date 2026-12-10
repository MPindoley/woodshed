import { intervalRole } from '../../theory/intervals'
import { INTERVAL_STYLE } from '../../ui/interval-colors'

const SHAPE_CLASS = {
  square: 'rounded-[2px]',
  circle: 'rounded-full',
  diamond: 'rotate-45 scale-[0.8] rounded-[2px]',
  ring: 'rounded-full border-2',
}

/** Colored marker in its interval shape; decorative, the chip's text carries the meaning. */
export function Marker({ degree }: { degree: string }) {
  const s = INTERVAL_STYLE[intervalRole(degree)]
  return (
    <span
      aria-hidden
      className={`inline-block size-3.5 shrink-0 ${SHAPE_CLASS[s.shape]}`}
      style={s.shape === 'ring' ? { borderColor: s.color } : { background: s.color }}
    />
  )
}

export function DegreeChip({ degree, note }: { degree: string; note?: string }) {
  return (
    <span
      title={INTERVAL_STYLE[intervalRole(degree)].label}
      className="inline-flex items-center gap-1.5 rounded-md border border-line px-2 py-0.5"
    >
      <Marker degree={degree} />
      <span className="font-semibold">{degree}</span>
      {note && <span className="text-muted">{note}</span>}
    </span>
  )
}
