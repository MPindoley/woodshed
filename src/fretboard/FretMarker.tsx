import { intervalRole } from '../theory/intervals'
import { INTERVAL_STYLE } from '../ui/interval-colors'

export const R = 13

/** One note on the neck: interval color, interval shape, and an optional label. */
export function FretMarker(props: { x: number; y: number; degree: string; text: string; opacity?: number }) {
  const { x, y, degree, text, opacity = 1 } = props
  const { color, shape } = INTERVAL_STYLE[intervalRole(degree)]
  const ring = shape === 'ring'
  const fill = ring ? 'var(--color-bg)' : color
  const outline = { stroke: 'rgba(0,0,0,0.45)', strokeWidth: 1 }
  return (
    <g opacity={opacity}>
      {shape === 'square' && (
        <rect x={x - R} y={y - R} width={2 * R} height={2 * R} rx={3} fill={fill} {...outline} />
      )}
      {shape === 'circle' && <circle cx={x} cy={y} r={R} fill={fill} {...outline} />}
      {shape === 'diamond' && (
        <polygon
          points={`${x},${y - R - 2} ${x + R + 2},${y} ${x},${y + R + 2} ${x - R - 2},${y}`}
          fill={fill}
          {...outline}
        />
      )}
      {ring && <circle cx={x} cy={y} r={R - 1} fill={fill} stroke={color} strokeWidth={3} />}
      {text && (
        <text
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={text.length > 2 ? 10 : 12}
          fontWeight={700}
          fill={ring ? color : 'var(--color-marker-ink)'}
          className="pointer-events-none select-none tabular-nums"
        >
          {text}
        </text>
      )}
    </g>
  )
}
