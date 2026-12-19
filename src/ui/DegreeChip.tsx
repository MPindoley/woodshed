import { intervalRole } from '../theory/intervals'
import { INTERVAL_STYLE } from './interval-colors'
import { music } from './music'

const SHAPE_CLASS = {
  square: 'rounded-[2px]',
  circle: 'rounded-full',
  diamond: 'rotate-45 scale-[0.8] rounded-[2px]',
  ring: 'rounded-full border-2',
}

/** Colored marker in its interval shape; decorative, the text beside it carries the meaning. */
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

/** A degree with its marker (and its note), set as text: ♭3 E♭. */
export function DegreeChip({ degree, note }: { degree: string; note?: string }) {
  return (
    <span
      title={INTERVAL_STYLE[intervalRole(degree)].label}
      className="inline-flex items-center gap-1.5 whitespace-nowrap tabular-nums"
    >
      <Marker degree={degree} />
      <span className="font-extrabold">{music(degree)}</span>
      {note && <span className="text-muted">{music(note)}</span>}
    </span>
  )
}
