import { GAP, type NeckLayout } from './geometry'

const SINGLE = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE = [12, 24]
const GAUGE = [1, 1.3, 1.7, 2.3, 2.9, 3.5]

// Full variable names, so Tailwind sees them and keeps the tokens.
const WOOD = {
  // Flat, theme-following board: the Engraved look's default.
  engraved: { base: 'var(--color-board)', grain: 'var(--color-board)', inlay: 'var(--color-board-inlay)' },
  rosewood: {
    base: 'var(--color-rosewood)',
    grain: 'var(--color-rosewood-grain)',
    inlay: 'var(--color-inlay-rosewood)',
  },
  maple: { base: 'var(--color-maple)', grain: 'var(--color-maple-grain)', inlay: 'var(--color-inlay-maple)' },
}

const span = (a: number, b: number) => ({ x: Math.min(a, b), width: Math.abs(b - a) })

/** Wood, inlays, frets, nut, strings and fret numbers. Purely decorative: the markers carry the meaning. */
export function NeckArt(props: {
  n: NeckLayout
  frets: number
  strings: number
  capo: number
  wood: keyof typeof WOOD
  window?: [number, number]
}) {
  const { n, frets, strings, capo, wood, window } = props
  const top = n.top - GAP / 2 + 6
  const height = n.bottom - n.top + GAP - 12
  // -1 when the nut is on the left (right-handed), +1 when the neck is mirrored.
  const toNut = n.wireX(0) < n.wireX(1) ? -1 : 1
  const openEdge = n.noteX(0) + toNut * 18
  const yMid = (a: number, b: number) => (n.stringY(a) + n.stringY(b)) / 2
  const fretRange = Array.from({ length: frets }, (_, i) => i + 1)
  return (
    <g aria-hidden>
      <defs>
        <linearGradient id={`wood-${wood}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={WOOD[wood].grain} />
          <stop offset="0.5" stopColor={WOOD[wood].base} />
          <stop offset="1" stopColor={WOOD[wood].grain} />
        </linearGradient>
      </defs>
      <rect
        {...span(n.wireX(0), n.wireX(frets))}
        y={top}
        height={height}
        fill={`url(#wood-${wood})`}
        rx={2}
      />
      {window && (
        <rect
          {...span(window[0] <= capo ? openEdge : n.wireX(window[0] - 1), n.wireX(window[1]))}
          y={top - 4}
          height={height + 8}
          rx={4}
          fill="rgba(255,255,255,0.10)"
          stroke="var(--color-accent)"
          strokeWidth={2}
        />
      )}
      {SINGLE.filter((f) => f <= frets).map((f) => (
        <circle key={f} cx={n.noteX(f)} cy={yMid(3, 4)} r={5} fill={WOOD[wood].inlay} />
      ))}
      {DOUBLE.filter((f) => f <= frets).flatMap((f) =>
        [yMid(2, 3), yMid(4, 5)].map((y) => (
          <circle key={`${f}-${y}`} cx={n.noteX(f)} cy={y} r={5} fill={WOOD[wood].inlay} />
        )),
      )}
      {fretRange.map((f) => (
        <line
          key={f}
          x1={n.wireX(f)}
          x2={n.wireX(f)}
          y1={top}
          y2={top + height}
          stroke="var(--color-fret)"
          strokeWidth={2.5}
        />
      ))}
      <rect
        {...span(n.wireX(0) - 4, n.wireX(0) + 4)}
        y={top - 2}
        height={height + 4}
        fill="var(--color-nut)"
      />
      {capo > 0 && (
        <>
          <rect
            {...span(openEdge, n.wireX(capo - 1))}
            y={top - 4}
            height={height + 8}
            fill="var(--color-bg)"
            opacity={0.6}
          />
          <rect
            {...span(n.wireX(capo) + toNut * 9, n.wireX(capo) + toNut * 3)}
            y={top - 6}
            height={height + 12}
            rx={3}
            fill="var(--color-muted)"
          />
        </>
      )}
      {Array.from({ length: strings }, (_, i) => i + 1).map((s) => (
        <line
          key={s}
          x1={openEdge}
          x2={n.wireX(frets)}
          y1={n.stringY(s)}
          y2={n.stringY(s)}
          stroke={s >= 4 ? 'var(--color-wound)' : 'var(--color-string)'}
          strokeWidth={GAUGE[s - 1] ?? 3.5}
        />
      ))}
      {fretRange
        .filter((f) => f > capo)
        .map((f) => (
          <text
            key={f}
            x={n.noteX(f)}
            y={n.bottom + 32}
            textAnchor="middle"
            fontSize={15}
            fontWeight={SINGLE.includes(f) || DOUBLE.includes(f) ? 700 : 400}
            fill="var(--color-muted)"
            className="tabular-nums"
          >
            {f - capo}
          </text>
        ))}
    </g>
  )
}
