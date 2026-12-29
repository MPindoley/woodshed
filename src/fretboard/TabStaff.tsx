import { useLayoutEffect, useRef, useState } from 'react'
import { usePhone } from '../ui/usePhone'
import { FretMarker } from './FretMarker'
import { tabWords } from './tabWords'

/** One note of a tab column: its fret (or `x`) and the engraver's marks for what it does. */
export interface TabNote {
  /** String 1 = high E. */
  string: number
  text: string
  /** A bend's size in semitones: an arrow up from the note, labelled ½, full, 1½ or 2. */
  bend?: number
  /** The bend comes back down: an arrow down after it. Without `bend`, the one the note before held over a tie. */
  release?: boolean
  /** A wavy line after the note. */
  vibrato?: boolean
  /** h or p (a slur) or a slide (/ \) to the next note on this string, `to` columns on. */
  slur?: { mark: 'h' | 'p' | '/' | '\\'; to: number }
}

/** One grid step of tab: the fret (or `x`) on each string it plays, and the pick's direction. */
export interface TabCol {
  notes: TabNote[]
  stroke?: 'down' | 'up'
  /** The pick swings past without touching the strings (a rest): its arrow is drawn faint. */
  rest?: boolean
  /** Degrees to show under the staff in their interval markers, top string first. */
  under?: string[]
}

const COUNT = ['', 'e', '&', 'a']
/** By semitones; an imported song also has quarter tones. */
const BEND: Record<number, string> = {
  0.5: '¼',
  1: '½',
  1.5: '¾',
  2: 'full',
  3: '1½',
  4: '2',
  5: '2½',
  6: '3',
}
/** Degree markers under the staff are the neck's, a little smaller, and smaller still to fit a narrow column. */
const UNDER = 0.78
const ROW = 24
/** A step's width: stretched to fill the row, within these. */
const MIN_STEP = 22
const MAX_STEP = 40

/** An arrowhead at (x, y) pointing up (or down). */
const head = (x: number, y: number, up: boolean) =>
  `M${x - 3.5} ${y + (up ? 5 : -5)}L${x} ${y}L${x + 3.5} ${y + (up ? 5 : -5)}`

/** The marks of one note: slurs and slides to the next note, a bend's arrow, a vibrato wave. */
export function NoteMarks({
  n,
  x,
  w,
  y,
  top,
  end,
}: {
  n: TabNote
  x: number
  w: number
  y: number
  top: number
  end: number
}) {
  const ink = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' as const }
  const out = []
  if (n.slur) {
    const x2 = Math.min(x + n.slur.to * w, end)
    if (n.slur.mark === 'h' || n.slur.mark === 'p') {
      const mid = (x + x2) / 2
      out.push(
        <path key="slur" d={`M${x + 3} ${y - 9}Q${mid} ${y - 20} ${x2 - 3} ${y - 9}`} {...ink} />,
        <text key="hp" x={mid} y={y - 19} textAnchor="middle" fontSize={11} className="fill-ink font-bold">
          {n.slur.mark}
        </text>,
      )
    } else {
      const up = n.slur.mark === '/'
      out.push(
        <path key="slide" d={`M${x + 7} ${y + (up ? 5 : -5)}L${x2 - 7} ${y + (up ? -5 : 5)}`} {...ink} />,
      )
    }
  }
  const arrowX = x + w * 0.75
  if (n.bend) {
    out.push(
      <path
        key="bend"
        d={`M${x + 7} ${y - 2}Q${arrowX} ${y - 2} ${arrowX} ${top}${head(arrowX, top, true)}`}
        {...ink}
      />,
      <text
        key="amount"
        x={arrowX}
        y={top - 4}
        textAnchor="middle"
        fontSize={12}
        className="fill-ink font-bold"
      >
        {BEND[n.bend] ?? n.bend}
      </text>,
    )
  }
  if (n.release) {
    const from = n.bend ? arrowX : x
    const to = from + w * 0.6
    out.push(
      <path
        key="release"
        d={`M${from} ${top}Q${to} ${top} ${to} ${y - 8}${head(to, y - 8, false)}`}
        {...ink}
      />,
    )
  }
  if (n.vibrato) {
    const from = n.bend ? x + w * (n.release ? 1.5 : 0.95) : x - 4
    const wave = Array.from({ length: 4 }, (_, i) => `l${w * 0.2} ${i % 2 ? 4 : -4}`).join('')
    out.push(<path key="vib" d={`M${from} ${top + 6}${wave}`} {...ink} strokeLinejoin="round" />)
  }
  return <>{out}</>
}

/** A pick stroke: a shaft and a chevron pointing down (towards the floor) or up. */
export function StrokeMark({ x, y, up }: { x: number; y: number; up: boolean }) {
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
 * Tab, high E on top: one bar of `perRow` steps per row, as wide as the room allows, the count (1 e & a) and the
 * pick's strokes above it, the step heard now boxed in heavy ink. A screen reader gets it as a list, step by step.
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
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setRoom(e!.contentRect.width))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  const left = 10
  // Whole pixels, so the bar lines stay crisp.
  const w = Math.floor(Math.min(MAX_STEP, Math.max(MIN_STEP, (room - 2 * left) / perRow)))
  // A diamond marker is 30 units wide: two in neighbouring columns keep 2 px apart.
  const under = Math.min(UNDER, (w - 2) / 30)
  const gap = phone ? 17 : 19
  // Room above the staff for bend arrows, vibrato and slurs on the top string; below it for the degree row.
  const marked = cols.some((c) => c.notes.some((n) => n.bend || n.vibrato || (n.slur && n.string === 1)))
  const top = (cols.some((c) => c.stroke) ? 44 : 24) + (marked ? 30 : 0)
  const below = Math.max(0, ...cols.map((c) => c.under?.length ?? 0)) * ROW
  const width = left * 2 + perRow * w
  const height = top + (strings - 1) * gap + 12 + below
  const rows = Array.from({ length: Math.ceil(cols.length / perRow) }, (_, r) =>
    cols.slice(r * perRow, (r + 1) * perRow),
  )
  const y = (s: number) => top + (s - 1) * gap
  return (
    <div className="relative min-w-0">
      <div ref={box} role="img" aria-label={label} className="flex flex-col gap-2 overflow-x-auto">
        {rows.map((row, r) => (
          <svg key={r} width={width} height={height} className="shrink-0 text-ink" aria-hidden>
            {Array.from({ length: strings }, (_, i) => (
              <line key={i} x1={left} x2={width - left} y1={y(i + 1)} y2={y(i + 1)} className="stroke-rule" />
            ))}
            {[left, width - left].map((x) => (
              <line
                key={x}
                x1={x}
                x2={x}
                y1={y(1)}
                y2={y(strings)}
                className="stroke-ink"
                strokeWidth={1.5}
              />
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
                    {beat ? Math.floor(k / perBeat) + 1 : perBeat === 4 ? COUNT[k % 4] : ''}
                  </text>
                  {col.stroke && (
                    <g opacity={col.rest ? 0.3 : 1}>
                      <StrokeMark x={x} y={31} up={col.stroke === 'up'} />
                    </g>
                  )}
                  {col.notes.map((n) => (
                    <NoteMarks
                      key={n.string}
                      n={n}
                      x={x}
                      w={w}
                      y={y(n.string)}
                      top={top - 22}
                      end={width - left}
                    />
                  ))}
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
                  {col.under?.map((d, j) => (
                    <g key={j} transform={`translate(${x} ${y(strings) + 22 + j * ROW}) scale(${under})`}>
                      <FretMarker x={0} y={0} degree={d} text={d} named />
                    </g>
                  ))}
                </g>
              )
            })}
          </svg>
        ))}
      </div>
      <ol aria-label={`${label}, in words`} className="sr-only">
        {tabWords(cols, perBeat, perRow).map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ol>
    </div>
  )
}
