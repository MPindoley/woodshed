import { usePhone } from '../ui/usePhone'

/** One grid step of tab: the fret (or `x`) on each string it plays, and the pick's direction. */
export interface TabCol {
  /** String 1 = high E. */
  notes: { string: number; text: string }[]
  stroke?: 'down' | 'up'
  /** The pick swings past without touching the strings (a rest): its arrow is drawn faint. */
  rest?: boolean
}

const COUNT = ['', 'e', '&', 'a']

/** A pick stroke: a shaft and a chevron pointing down (towards the floor) or up. */
function StrokeMark({ x, y, up }: { x: number; y: number; up: boolean }) {
  const d = up ? -1 : 1
  return (
    <path
      d={`M${x} ${y - 6 * d}V${y + 6 * d}M${x - 4} ${y + 2 * d}L${x} ${y + 6 * d}L${x + 4} ${y + 2 * d}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  )
}

/**
 * Tab, high E on top: one bar of `perRow` steps per row, the count (1 e & a) and the pick's strokes above it, the
 * step heard now boxed in heavy ink.
 */
export function TabStaff({
  cols,
  perBeat = 4,
  perRow = 16,
  current = null,
  strings = 6,
  label,
}: {
  cols: TabCol[]
  perBeat?: number
  perRow?: number
  current?: number | null
  strings?: number
  label: string
}) {
  const phone = usePhone()
  const w = phone ? 22 : 30
  const gap = phone ? 17 : 19
  const head = cols.some((c) => c.stroke) ? 44 : 24
  const left = 10
  const width = left * 2 + perRow * w
  const height = head + (strings - 1) * gap + 12
  const rows = Array.from({ length: Math.ceil(cols.length / perRow) }, (_, r) =>
    cols.slice(r * perRow, (r + 1) * perRow),
  )
  const y = (s: number) => head + (s - 1) * gap
  return (
    <div role="img" aria-label={label} className="flex flex-col gap-2 overflow-x-auto">
      {rows.map((row, r) => (
        <svg key={r} width={width} height={height} className="shrink-0 text-ink" aria-hidden>
          {Array.from({ length: strings }, (_, i) => (
            <line key={i} x1={left} x2={width - left} y1={y(i + 1)} y2={y(i + 1)} className="stroke-rule" />
          ))}
          {[left, width - left].map((x) => (
            <line key={x} x1={x} x2={x} y1={y(1)} y2={y(strings)} className="stroke-ink" strokeWidth={1.5} />
          ))}
          {row.map((col, k) => {
            const i = r * perRow + k
            const x = left + (k + 0.5) * w
            const beat = k % perBeat === 0
            return (
              <g key={k}>
                {current === i && (
                  <rect
                    x={x - w / 2 + 1}
                    y={1}
                    width={w - 2}
                    height={height - 2}
                    rx={2}
                    fill="none"
                    className="stroke-ink"
                    strokeWidth={2.5}
                  />
                )}
                <text
                  x={x}
                  y={15}
                  textAnchor="middle"
                  className={beat ? 'fill-ink font-extrabold' : 'fill-muted'}
                  fontSize={phone ? 13 : 15}
                >
                  {beat && perBeat === 4 ? Math.floor(k / perBeat) + 1 : perBeat === 4 ? COUNT[k % 4] : ''}
                </text>
                {col.stroke && (
                  <g opacity={col.rest ? 0.3 : 1}>
                    <StrokeMark x={x} y={31} up={col.stroke === 'up'} />
                  </g>
                )}
                {col.notes.map((n) => (
                  <g key={n.string}>
                    <rect
                      x={x - w / 2 + 2}
                      y={y(n.string) - 7}
                      width={w - 4}
                      height={14}
                      className="fill-bg"
                    />
                    <text
                      x={x}
                      y={y(n.string) + 5}
                      textAnchor="middle"
                      fontSize={phone ? 14 : 15}
                      className="fill-ink font-bold"
                    >
                      {n.text}
                    </text>
                  </g>
                ))}
              </g>
            )
          })}
        </svg>
      ))}
    </div>
  )
}
