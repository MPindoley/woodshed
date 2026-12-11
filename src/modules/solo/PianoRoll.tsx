import { useEffect, useRef, useState } from 'react'
import type { BackingConfig } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { playTake, type Recording } from '../../audio/recorder'
import { bestMoment, breathless, landings, type PlacedNote, type Take } from '../../practice/take'
import { intervalRole } from '../../theory/intervals'
import { INTERVAL_STYLE } from '../../ui/interval-colors'
import { button } from '../rhythm/parts'

const BAR_W = 160
const ROW = 16
const TOP = 22
const BOTTOM = 20
const r = 6

/** A note's start: its interval shape and color; chord tones filled, scale tones hollow, outside notes ringed. */
function RollMarker({ x, y, note }: { x: number; y: number; note: PlacedNote }) {
  const s = INTERVAL_STYLE[note.role === 'outside' ? 'altered' : intervalRole(note.degree)]
  const fill = note.role === 'chord' ? s.color : 'var(--color-bg)'
  const line = {
    fill,
    stroke: note.role === 'chord' ? 'rgba(0,0,0,0.45)' : s.color,
    strokeWidth: note.role === 'chord' ? 1 : 2,
  }
  if (s.shape === 'square') return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={2} {...line} />
  if (s.shape === 'diamond')
    return (
      <polygon points={`${x},${y - r - 1} ${x + r + 1},${y} ${x},${y + r + 1} ${x - r - 1},${y}`} {...line} />
    )
  return <circle cx={x} cy={y} r={r} {...line} />
}

/**
 * The take over the changes: each note by time and pitch with its degree over the chord of the moment, the
 * best moment, any 4 bars without a breath, and playback of the take with the band re-played under it.
 */
export function PianoRoll(props: { take: Take; placed: PlacedNote[]; rec: Recording; band: BackingConfig }) {
  const { take, placed, rec, band } = props
  const scroller = useRef<HTMLDivElement>(null)
  const handle = useRef<{ stop: () => void } | null>(null)
  const [play, setPlay] = useState<{ start: number; from: number } | null>(null)
  const [t, setT] = useState<number | null>(null)

  const best = bestMoment(take, placed)
  const flags = breathless(take, placed)
  const marks = landings(take, placed)
  const midis = placed.map((p) => p.midi)
  const high = Math.max(...midis) + 1
  const low = Math.min(...midis) - 1
  const width = take.bars.length * BAR_W
  const height = TOP + (high - low + 1) * ROW + BOTTOM
  const y = (midi: number) => TOP + (high - midi) * ROW + ROW / 2
  const x = (time: number) => {
    const i = Math.max(
      0,
      take.bars.findLastIndex((b) => b.time <= time),
    )
    const b = take.bars[i]!
    return Math.max(0, Math.min(width, (i + (time - b.time) / b.length) * BAR_W))
  }

  const playFrom = (i: number) => {
    handle.current?.stop()
    const bar = take.bars[i]!
    const p = playTake(rec, band, { index: bar.index, time: bar.time }, () => {
      handle.current = null
      setPlay(null)
      setT(null)
    })
    handle.current = p
    setPlay({ start: p.start, from: bar.time })
  }
  const stop = () => {
    handle.current?.stop()
    handle.current = null
    setPlay(null)
    setT(null)
  }
  useEffect(() => () => handle.current?.stop(), [])
  useEffect(() => {
    if (!play) return
    const { ctx } = audio()
    let raf = 0
    const tick = () => {
      const now = play.from + ctx.currentTime - (ctx.outputLatency || 0) - play.start
      setT(now)
      // Keep the playhead in view on a narrow screen.
      const el = scroller.current
      const px = x(now)
      if (el && (px < el.scrollLeft || px > el.scrollLeft + el.clientWidth - 24)) el.scrollLeft = px - 24
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // x is derived from the take, which doesn't change while this roll is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play])

  const roles = (role: PlacedNote['role']) => placed.filter((p) => p.role === role).length
  const label =
    `Piano roll: ${placed.length} notes, ${roles('chord')} chord tones, ${roles('scale')} scale tones, ` +
    `${roles('outside')} outside. ${marks.filter((m) => m.landed).length} of ${marks.length} changes landed.` +
    (best === null ? '' : ` Best moment: bars ${best + 1}–${best + 2}.`) +
    (flags.length ? ` No breath for 4 bars from bar ${flags.map((f) => f + 1).join(', ')}.` : '')

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        {play ? (
          <button type="button" className={button} onClick={stop}>
            Stop playback
          </button>
        ) : (
          <button type="button" className={button} onClick={() => playFrom(0)}>
            Play the take
          </button>
        )}
        {best !== null && (
          <button type="button" className={button} onClick={() => playFrom(best)}>
            Play the best moment
          </button>
        )}
      </div>
      <p className="text-sm text-muted">
        Filled: chord tone. Hollow: scale tone. Ring: outside. Tap a bar to play from there.
      </p>
      <div
        ref={scroller}
        className="overflow-x-auto rounded-lg border border-line bg-bg [contain:inline-size]"
      >
        <svg width={width} height={height} role="img" aria-label={label} className="block">
          {best !== null && (
            <rect
              x={best * BAR_W}
              y={0}
              width={2 * BAR_W}
              height={height}
              className="fill-accent"
              opacity={0.12}
            />
          )}
          {take.bars.map((_, i) => (
            <g key={i}>
              <rect
                x={i * BAR_W}
                y={0}
                width={BAR_W}
                height={height}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => playFrom(i)}
              />
              {Array.from({ length: take.feel.beats }, (_, k) => (
                <line
                  key={k}
                  x1={(i + k / take.feel.beats) * BAR_W}
                  x2={(i + k / take.feel.beats) * BAR_W}
                  y1={TOP}
                  y2={height - BOTTOM}
                  className="stroke-line"
                  strokeWidth={k ? 0.5 : 1.5}
                  pointerEvents="none"
                />
              ))}
            </g>
          ))}
          {marks.map((m, k) => (
            <text
              key={k}
              x={x(m.change.time) + 4}
              y={15}
              fontSize={13}
              fontWeight={600}
              className={m.landed ? 'fill-ink' : 'fill-muted'}
              pointerEvents="none"
            >
              {m.change.chord.symbol}
              {m.landed ? ' ✓' : ''}
            </text>
          ))}
          {placed.map((p, k) => {
            const s = INTERVAL_STYLE[p.role === 'outside' ? 'altered' : intervalRole(p.degree)]
            const x0 = x(p.start)
            return (
              <g key={k} pointerEvents="none">
                <rect
                  x={x0}
                  y={y(p.midi) - 3}
                  width={Math.max(4, x(p.end) - x0)}
                  height={6}
                  rx={3}
                  fill={s.color}
                  opacity={0.35}
                />
                <RollMarker x={x0} y={y(p.midi)} note={p} />
                <text x={x0 + 9} y={y(p.midi) - 7} fontSize={11} className="fill-ink tabular-nums">
                  {p.degree}
                </text>
              </g>
            )
          })}
          {best !== null && (
            <text
              x={best * BAR_W + 4}
              y={height - 6}
              fontSize={12}
              className="fill-accent"
              pointerEvents="none"
            >
              Best moment
            </text>
          )}
          {flags.map((f) => (
            <g key={f} pointerEvents="none">
              <line
                x1={f * BAR_W + 4}
                x2={(f + 4) * BAR_W - 4}
                y1={height - BOTTOM + 3}
                y2={height - BOTTOM + 3}
                className="stroke-muted"
                strokeDasharray="4 3"
              />
              <text
                x={(f + 2) * BAR_W}
                y={height - 5}
                fontSize={12}
                textAnchor="middle"
                className="fill-muted"
              >
                No breath for 4 bars
              </text>
            </g>
          ))}
          {t !== null && (
            <line x1={x(t)} x2={x(t)} y1={0} y2={height} className="stroke-accent" strokeWidth={2} />
          )}
        </svg>
      </div>
    </div>
  )
}
