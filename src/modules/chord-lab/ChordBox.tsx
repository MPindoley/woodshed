import { intervalRole } from '../../theory/intervals'
import type { FretNote } from '../../theory/types'
import { INTERVAL_STYLE } from '../../ui/interval-colors'
import { useSettings } from '../../ui/settings'

const GAP = 11 // between strings
const ROW = 13 // between frets
const SIDE = 17 // room for the base fret number, beside the low string
const EDGE = 7 // beside the high string
const TOP = 13 // room for x and o
const R = 4.6

/**
 * A small engraved chord diagram: strings upright (low string on the left, mirrored like the neck when left-handed),
 * the nut on top or the base fret numbered, x over muted strings, o over open ones, each note in its interval color
 * and shape. Decorative: the card around it names the frets and notes.
 */
export function ChordBox({
  notes,
  strings = 6,
  capo = 0,
}: {
  notes: FretNote[]
  strings?: number
  capo?: number
}) {
  const leftHanded = useSettings((s) => s.leftHanded)
  const rel = (n: FretNote) => n.fret - capo
  const fretted = notes.filter((n) => rel(n) > 0).map(rel)
  const top = fretted.length ? Math.max(...fretted) : 0
  const base = top <= 4 ? 1 : Math.min(...fretted)
  const rows = Math.max(4, top - base + 1)
  const x = (s: number) => (leftHanded ? EDGE + (s - 1) * GAP : SIDE + (strings - s) * GAP)
  const y = (f: number) => TOP + (f - base + 0.5) * ROW
  const bottom = TOP + rows * ROW
  const all = Array.from({ length: strings }, (_, i) => i + 1)
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${SIDE + (strings - 1) * GAP + EDGE} ${bottom + 3}`}
      className="h-auto w-[5.25rem] overflow-visible"
      fill="none"
      stroke="currentColor"
    >
      {all.map((s) => (
        <line key={s} x1={x(s)} x2={x(s)} y1={TOP} y2={bottom} strokeWidth={0.9} />
      ))}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line
          key={r}
          x1={Math.min(x(strings), x(1)) - 0.5}
          x2={Math.max(x(strings), x(1)) + 0.5}
          y1={TOP + r * ROW}
          y2={TOP + r * ROW}
          strokeWidth={r === 0 && base === 1 ? 3 : 0.9}
        />
      ))}
      {base > 1 && (
        <text
          x={x(strings) + (leftHanded ? 5 : -5)}
          y={y(base)}
          textAnchor={leftHanded ? 'start' : 'end'}
          dominantBaseline="central"
          fontSize={10}
          fontWeight={700}
          fill="currentColor"
          stroke="none"
        >
          {base}
        </text>
      )}
      {all.map((s) => {
        const n = notes.find((n) => n.string === s)
        if (n && rel(n) > 0) return null
        return n ? (
          <circle key={s} cx={x(s)} cy={TOP - 6} r={3} strokeWidth={1.2} />
        ) : (
          <path key={s} d={`M${x(s) - 2.6} ${TOP - 8.6}l5.2 5.2m0 -5.2l-5.2 5.2`} strokeWidth={1.2} />
        )
      })}
      {notes
        .filter((n) => rel(n) > 0)
        .map((n) => {
          const { color, shape } = INTERVAL_STYLE[intervalRole(n.degree)]
          const [cx, cy] = [x(n.string), y(rel(n))]
          const key = `${n.string}:${n.fret}`
          if (shape === 'square')
            return (
              <rect key={key} x={cx - R} y={cy - R} width={2 * R} height={2 * R} fill={color} stroke="none" />
            )
          if (shape === 'diamond')
            return (
              <path
                key={key}
                d={`M${cx} ${cy - R - 1}l${R + 1} ${R + 1}l${-R - 1} ${R + 1}l${-R - 1} ${-R - 1}z`}
                fill={color}
                stroke="none"
              />
            )
          if (shape === 'ring')
            return (
              <circle
                key={key}
                cx={cx}
                cy={cy}
                r={R - 0.6}
                fill="var(--color-bg)"
                stroke={color}
                strokeWidth={1.8}
              />
            )
          return <circle key={key} cx={cx} cy={cy} r={R} fill={color} stroke="none" />
        })}
    </svg>
  )
}
