import type { SVGAttributes } from 'react'
import { intervalRole } from '../theory/intervals'
import { INTERVAL_STYLE, type MarkerShape } from '../ui/interval-colors'
import { music } from '../ui/music'

export const R = 13
const HALO = 5 // a page-colored rim, so a marker reads on any board and parts from its neighbours
const RING = 3 // the altered marker's outline

function outline(shape: MarkerShape, x: number, y: number, paint: SVGAttributes<SVGElement>) {
  if (shape === 'square') return <rect x={x - R} y={y - R} width={2 * R} height={2 * R} rx={2} {...paint} />
  if (shape === 'diamond') {
    const d = R + 2 // a diamond needs a longer reach to look as big as a circle
    return <polygon points={`${x},${y - d} ${x + d},${y} ${x},${y + d} ${x - d},${y}`} {...paint} />
  }
  return <circle cx={x} cy={y} r={shape === 'ring' ? R - 1 : R} {...paint} />
}

/**
 * One note on the neck: interval color, interval shape and an optional label. A ghost (faded context, or the
 * ghosted hint level) is a pale tint with a dashed outline, so it differs from a full marker without color.
 */
export function FretMarker(props: {
  x: number
  y: number
  degree: string
  text: string
  opacity?: number
  ghost?: boolean
}) {
  const { x, y, degree, text, opacity = 1, ghost = false } = props
  const { color, shape, ink } = INTERVAL_STYLE[intervalRole(degree)]
  const ring = shape === 'ring'
  const label = music(text)
  const mark: SVGAttributes<SVGElement> = ghost
    ? {
        fill: ring ? 'none' : color,
        fillOpacity: 0.28,
        stroke: color,
        strokeWidth: ring ? 2 : 1.5,
        strokeDasharray: '3.5 2.5',
      }
    : ring
      ? { fill: 'none', stroke: color, strokeWidth: RING }
      : { fill: color }
  return (
    <g>
      {/* Knocks the board out under the marker (strings, inlays), so even a faded one shows nothing through it. */}
      {outline(shape, x, y, {
        fill: 'var(--color-bg)',
        stroke: 'var(--color-bg)',
        strokeWidth: HALO + (ring ? RING : 0),
      })}
      <g opacity={opacity}>{outline(shape, x, y, mark)}</g>
      {/* The label stays at full strength; on a faded or ghost marker it is ink on the pale tint. */}
      {label && (
        <text
          x={x}
          y={y}
          textAnchor="middle"
          dominantBaseline="central"
          fontSize={label.length > 2 ? 13 : 17}
          fontWeight={800}
          fill={ghost || opacity < 1 ? 'var(--color-ink)' : ink}
          className="pointer-events-none select-none tabular-nums"
        >
          {label}
        </text>
      )}
    </g>
  )
}
