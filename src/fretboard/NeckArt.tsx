import type { NeckLayout } from './geometry'

const SINGLE = [3, 5, 7, 9, 15, 17, 19, 21]
const DOUBLE = [12, 24]
const GAUGE = [1, 1.3, 1.7, 2.2, 2.7, 3.2]

// Full variable names, so Tailwind sees them and keeps the tokens. The engraved board is ink on paper (light lines
// on the plate) and follows the theme; rosewood and maple keep their own metal and bone in both themes.
const BOARDS = {
  engraved: {
    base: 'var(--color-board)',
    grain: '',
    line: 'var(--color-board-line)',
    fret: 'var(--color-board-line)',
    fretWidth: 1.5,
    nut: 'var(--color-board-line)',
    string: 'var(--color-board-line)',
    wound: 'var(--color-board-line)',
    inlay: 'var(--color-board-inlay)',
  },
  rosewood: {
    base: 'var(--color-rosewood)',
    grain: 'var(--color-rosewood-grain)',
    line: 'var(--color-nut)',
    fret: 'var(--color-fret)',
    fretWidth: 2.5,
    nut: 'var(--color-nut)',
    string: 'var(--color-string)',
    wound: 'var(--color-wound)',
    inlay: 'var(--color-inlay-rosewood)',
  },
  // Light wood needs darker metal than the shared fret and string tokens give.
  maple: {
    base: 'var(--color-maple)',
    grain: 'var(--color-maple-grain)',
    line: '#9c7a4c',
    fret: '#7f786c',
    fretWidth: 2.5,
    nut: 'var(--color-nut)',
    string: '#57524a',
    wound: '#6b5c47',
    inlay: 'var(--color-inlay-maple)',
  },
}

const span = (a: number, b: number) => ({ x: Math.min(a, b), width: Math.abs(b - a) })

/**
 * Board, inlays, frets, nut, strings (the asked one heavy and numbered), capo, the shade outside the spotlight window, and fret numbers. Purely
 * decorative: the markers carry the meaning.
 */
export function NeckArt(props: {
  n: NeckLayout
  frets: number
  strings: number
  capo: number
  wood: keyof typeof BOARDS
  window?: [number, number]
  asked?: number
}) {
  const { n, frets, strings, capo, wood, window, asked } = props
  const b = BOARDS[wood]
  const { boardTop: top, boardBottom: bottom } = n
  const height = bottom - top
  // -1 when the nut is on the left (right-handed), +1 when the neck is mirrored.
  const toNut = n.wireX(0) < n.wireX(1) ? -1 : 1
  const openEdge = n.noteX(0) + toNut * 14 // under an open-string marker, so no stub shows past it
  const ends = { x1: openEdge, x2: n.wireX(frets) } // every string
  const yMid = (a: number, c: number) => (n.stringY(a) + n.stringY(c)) / 2
  const fretRange = Array.from({ length: frets }, (_, i) => i + 1)
  // The live part of the neck: the spotlight window, or everything from the capo up. The rest is shaded.
  const lo = Math.max(window?.[0] ?? 0, capo)
  const from = lo === 0 ? openEdge : n.wireX(lo - 1)
  const to = n.wireX(Math.min(window?.[1] ?? frets, frets))
  const shade = [span(openEdge, from), span(to, n.wireX(frets))].filter((s) => s.width > 0)
  const capoX = n.wireX(capo) + toNut * 6
  return (
    <g aria-hidden>
      {b.grain && (
        <defs>
          <linearGradient id={`wood-${wood}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={b.grain} />
            <stop offset="0.5" stopColor={b.base} />
            <stop offset="1" stopColor={b.grain} />
          </linearGradient>
        </defs>
      )}
      <rect
        {...span(n.wireX(0), n.wireX(frets))}
        y={top}
        height={height}
        fill={b.grain ? `url(#wood-${wood})` : b.base}
      />
      {[top, bottom].map((y) => (
        <line key={y} x1={n.wireX(0)} x2={n.wireX(frets)} y1={y} y2={y} stroke={b.line} strokeWidth={1} />
      ))}
      {SINGLE.filter((f) => f <= frets).map((f) => (
        <circle key={f} cx={n.noteX(f)} cy={yMid(3, 4)} r={3.5} fill={b.inlay} />
      ))}
      {DOUBLE.filter((f) => f <= frets).flatMap((f) =>
        [yMid(2, 3), yMid(4, 5)].map((y) => (
          <circle key={`${f}-${y}`} cx={n.noteX(f)} cy={y} r={3.5} fill={b.inlay} />
        )),
      )}
      {fretRange.map((f) => (
        <line
          key={f}
          x1={n.wireX(f)}
          x2={n.wireX(f)}
          y1={top}
          y2={bottom}
          stroke={b.fret}
          strokeWidth={b.fretWidth}
        />
      ))}
      <rect {...span(n.wireX(0) - 3, n.wireX(0) + 3)} y={top} height={height} fill={b.nut} />
      {Array.from({ length: strings }, (_, i) => i + 1).map((s) => (
        <line
          key={s}
          {...ends}
          y1={n.stringY(s)}
          y2={n.stringY(s)}
          stroke={s >= 4 ? b.wound : b.string}
          strokeWidth={GAUGE[s - 1] ?? 3.2}
        />
      ))}
      {asked && (
        <>
          {/* Cased in the page color, so the ink reads on every board. */}
          <line
            {...ends}
            y1={n.stringY(asked)}
            y2={n.stringY(asked)}
            stroke="var(--color-bg)"
            strokeWidth={10}
          />
          <line
            {...ends}
            y1={n.stringY(asked)}
            y2={n.stringY(asked)}
            stroke="var(--color-ink)"
            strokeWidth={5}
          />
        </>
      )}
      {shade.map((s) => (
        <rect key={s.x} {...s} y={top - 2} height={height + 4} fill="var(--color-bg)" opacity={0.62} />
      ))}
      {window && (
        <rect
          {...span(from, to)}
          y={top - 1.5}
          height={height + 3}
          fill="none"
          stroke="var(--color-ink)"
          strokeWidth={1.5}
        />
      )}
      {asked && (
        <>
          <circle cx={from + toNut * 11} cy={n.stringY(asked)} r={9} fill="var(--color-bg)" />
          <text
            x={from + toNut * 11}
            y={n.stringY(asked)}
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={17}
            fontWeight={800}
            fill="var(--color-ink)"
          >
            {asked}
          </text>
        </>
      )}
      {capo > 0 && (
        <>
          <rect
            {...span(capoX - 4.5, capoX + 4.5)}
            y={top - 4}
            height={height + 8}
            rx={4.5}
            fill="var(--color-ink)"
            stroke="var(--color-bg)"
            strokeWidth={2}
          />
          {/* Under the capo'd open notes, where their fret number would be. */}
          <text
            x={n.noteX(capo)}
            y={bottom + 19}
            textAnchor="middle"
            fontSize={13}
            fontWeight={800}
            fill="var(--color-ink)"
          >
            Capo {capo}
          </text>
        </>
      )}
      {fretRange
        .filter((f) => f > capo)
        .map((f) => (
          <text
            key={f}
            x={n.noteX(f)}
            y={bottom + 19}
            textAnchor="middle"
            fontSize={15}
            fontWeight={SINGLE.includes(f) || DOUBLE.includes(f) ? 800 : 500}
            fill="var(--color-muted)"
            className="tabular-nums"
          >
            {f - capo}
          </text>
        ))}
    </g>
  )
}
