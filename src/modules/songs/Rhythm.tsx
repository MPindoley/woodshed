import type { SongBar, SongBeat } from '../../theory/song'
import { beams, tuplets } from './sheet'

/** The length of a stem, and the room its rhythm takes with a tuplet's number at its end. */
export const STEM = 22
export const TUPLET = 13
const INK = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 } as const

/** How many flags or beams a value has. */
const tails = (b: SongBeat) => Math.max(0, Math.log2(b.value) - 2)

/** A rest at the middle of its staff, drawn as engraved. */
export function Rest({ x, y, beat }: { x: number; y: number; beat: Pick<SongBeat, 'value' | 'dots'> }) {
  const flags = Math.max(0, Math.log2(beat.value) - 2)
  const top = y - 3 - flags * 3
  return (
    <g>
      {beat.value === 1 && <path d={`M${x - 9} ${y - 3}h18v1h-4v4h-10v-4h-4Z`} fill="currentColor" />}
      {beat.value === 2 && <path d={`M${x - 9} ${y + 3}h18v-1h-4v-4h-10v4h-4Z`} fill="currentColor" />}
      {beat.value === 4 && (
        <path
          d={`M${x - 2.5} ${y - 10}L${x + 3.5} ${y - 2.5}C${x} ${y + 0.5} ${x + 0.5} ${y + 2.5} ${x + 4} ${y + 6}C${x - 0.5} ${y + 4} ${x - 3} ${y + 6} ${x + 0.5} ${y + 10}C${x - 6} ${y + 7} ${x - 4.5} ${y + 2} ${x} ${y + 3.5}L${x - 4} ${y - 2}C${x - 1} ${y - 4.5} ${x - 0.5} ${y - 7} ${x - 2.5} ${y - 10}Z`}
          fill="currentColor"
        />
      )}
      {flags > 0 && (
        <path
          d={`M${x + 4} ${top}L${x - 1} ${top + 12 + (flags - 1) * 6}${Array.from({ length: flags }, (_, i) => `M${x - 4 - i} ${top + 1 + i * 6}q3 4 ${7.5 - i * 0.5} -.5`).join('')}`}
          {...INK}
          strokeLinecap="round"
        />
      )}
      {Array.from({ length: flags }, (_, i) => (
        <circle key={i} cx={x - 3.5 - i} cy={top + 1 + i * 6} r={1.9} fill="currentColor" />
      ))}
      {Array.from({ length: beat.dots }, (_, i) => (
        <circle key={i} cx={x + (beat.value < 4 ? 13 : 9) + i * 4} cy={y - 1} r={1.5} fill="currentColor" />
      ))}
    </g>
  )
}

/**
 * One voice's rhythm beside the tab staff, from `y` outwards (down, or up over it): a stem for each note (half as
 * long for a half note, none for a whole one), beams or flags, dots, and the tuplets' numbers.
 */
export function Rhythm(props: {
  beats: readonly SongBeat[]
  time: SongBar['time']
  /** The middle of each beat. */
  xs: readonly number[]
  y: number
  up?: boolean
}) {
  const { beats, time, xs, y, up } = props
  const d = up ? -1 : 1
  const end = y + d * STEM
  const runs = beams(beats, time)
  const beamed = new Set(runs.flat())
  return (
    <g>
      {beats.map((b, i) => {
        if (!b.notes.length) return null
        const x = xs[i]!
        const flags = beamed.has(i) ? 0 : tails(b)
        return (
          <g key={i}>
            {b.value > 1 && <path d={`M${x} ${b.value === 2 ? y + (d * STEM) / 2 : y}V${end}`} {...INK} />}
            {Array.from({ length: flags }, (_, k) => (
              <path
                key={k}
                d={`M${x} ${end - d * k * 5}c1 ${-d * 4} 7 ${-d * 4} 6.5 ${-d * 10}`}
                {...INK}
                strokeWidth={1.75}
              />
            ))}
            {Array.from({ length: b.dots }, (_, k) => (
              <circle
                key={k}
                cx={x + (b.value === 1 ? 0 : 5) + k * 4}
                cy={y + d * (b.value === 2 ? 15 : 6)}
                r={1.5}
                fill="currentColor"
              />
            ))}
          </g>
        )
      })}
      {runs.flatMap((run) =>
        Array.from({ length: Math.max(...run.map((i) => tails(beats[i]!))) }, (_, k) => {
          const has = (i: number | undefined) => i !== undefined && run.includes(i) && tails(beats[i]!) > k
          return run.filter(has).flatMap((i) => {
            const x = xs[i]!
            // To the next note with this beam; one alone gets a stub towards the note it belongs with.
            const to = has(i + 1) ? xs[i + 1]! : has(i - 1) ? null : x + (i === run[0] ? 6 : -6)
            if (to === null) return []
            const line = end - d * (1.5 + k * 5)
            return [<path key={`${i}-${k}`} d={`M${x} ${line}H${to}`} {...INK} strokeWidth={3} />]
          })
        }),
      )}
      {tuplets(beats).map(({ from, to, ratio }) => {
        const mid = (xs[from]! + xs[to]!) / 2
        const line = end + d * 6
        const joined = runs.some((r) => r.includes(from) && r.includes(to))
        return (
          <g key={from}>
            {!joined && (
              <path
                d={`M${xs[from]! - 4} ${line - d * 4}V${line}H${mid - 7}M${mid + 7} ${line}H${xs[to]! + 4}V${line - d * 4}`}
                {...INK}
                strokeWidth={1}
              />
            )}
            <text
              x={mid}
              y={line + (up ? 3 : 5)}
              textAnchor="middle"
              fontSize={12}
              fontWeight={700}
              fill="currentColor"
            >
              {ratio[0]}
            </text>
          </g>
        )
      })}
    </g>
  )
}
