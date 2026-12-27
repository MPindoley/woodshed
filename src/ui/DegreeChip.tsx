import { FretMarker, R } from '../fretboard/FretMarker'
import { intervalRole } from '../theory/intervals'
import { INTERVAL_STYLE } from './interval-colors'
import { music } from './music'

/** The neck's marker at text size; decorative, the text beside it carries the meaning. */
export function Marker({ degree }: { degree: string }) {
  return (
    <svg aria-hidden viewBox={`${-R} ${-R} ${2 * R} ${2 * R}`} className="size-3.5 shrink-0 overflow-visible">
      <FretMarker x={0} y={0} degree={degree} text="" />
    </svg>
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
