import { useEffect, useRef, useState } from 'react'
import { Note } from 'tonal'
import { heardName } from '../../audio/check'
import type { BackingConfig } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { playTake, type Recording } from '../../audio/recorder'
import { bestMoment, breathless, landings, type PlacedNote, type Take } from '../../practice/take'
import { intervalRole } from '../../theory/intervals'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { INTERVAL_STYLE } from '../../ui/interval-colors'
import { music } from '../../ui/music'
import { usePhone } from '../../ui/usePhone'

const BAR_W = 160
const ROW = 18
const TOP = 46
const BOTTOM = 24
/** Room before the first downbeat, so a pickup or a note right on beat 1 is never cut off. */
const LEFT = 14
const RIGHT = 10
const GUTTER = 40
const r = 6.5

/** A note's start: its interval shape and color; chord tones filled, scale tones hollow, outside notes ringed. */
function RollMarker({ x, y, note }: { x: number; y: number; note: PlacedNote }) {
  const s = INTERVAL_STYLE[note.role === 'outside' ? 'altered' : intervalRole(note.degree)]
  const chordTone = note.role === 'chord'
  const line = {
    fill: chordTone ? s.color : 'var(--color-bg)',
    stroke: chordTone ? 'var(--color-bg)' : s.color,
    strokeWidth: chordTone ? 1.25 : note.role === 'outside' ? 2.5 : 2,
  }
  if (s.shape === 'square') return <rect x={x - r} y={y - r} width={2 * r} height={2 * r} rx={1} {...line} />
  if (s.shape === 'diamond')
    return (
      <polygon points={`${x},${y - r - 1} ${x + r + 1},${y} ${x},${y + r + 1} ${x - r - 1},${y}`} {...line} />
    )
  return <circle cx={x} cy={y} r={r} {...line} />
}

/**
 * The take over the changes: each note by time and pitch with its degree over the chord of the moment, the
 * best moment bracketed, any 4 bars without a breath, and playback of the take with the band re-played under it.
 */
export function PianoRoll(props: { take: Take; placed: PlacedNote[]; rec: Recording; band: BackingConfig }) {
  const { take, placed, rec, band } = props
  const scroller = useRef<HTMLDivElement>(null)
  const handle = useRef<{ stop: () => void } | null>(null)
  const [play, setPlay] = useState<{ start: number; from: number } | null>(null)
  const [t, setT] = useState<number | null>(null)
  // The phone draws the whole roll larger (markers, names and degrees), so it reads at arm's length.
  const k = usePhone() ? 1.35 : 1

  const best = bestMoment(take, placed)
  const flags = breathless(take, placed)
  const marks = landings(take, placed)
  const midis = placed.map((p) => p.midi)
  const high = Math.max(...midis) + 1
  const low = Math.min(...midis) - 1
  const rows = Array.from({ length: high - low + 1 }, (_, i) => high - i)
  const barX = (i: number) => LEFT + i * BAR_W
  const end = barX(take.bars.length)
  const width = end + RIGHT
  const height = TOP + rows.length * ROW + BOTTOM
  const y = (midi: number) => TOP + (high - midi) * ROW + ROW / 2
  const x = (time: number) => {
    const i = Math.max(
      0,
      take.bars.findLastIndex((b) => b.time <= time),
    )
    const b = take.bars[i]!
    return Math.max(LEFT / 2, Math.min(end, barX(i + (time - b.time) / b.length)))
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
  // Hidden (Today's pause) or gone: the playback stops, and so does its playhead.
  useEffect(
    () => () => {
      handle.current?.stop()
      handle.current = null
      setPlay(null)
      setT(null)
    },
    [],
  )
  useEffect(() => {
    if (!play) return
    const { ctx } = audio()
    let raf = 0
    const tick = () => {
      const now = play.from + ctx.currentTime - (ctx.outputLatency || 0) - play.start
      setT(now)
      // Keep the playhead in view on a narrow screen.
      const el = scroller.current
      const px = x(now) * k
      if (el && (px < el.scrollLeft || px > el.scrollLeft + el.clientWidth - 24)) el.scrollLeft = px - 24
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // x is derived from the take, which doesn't change while this roll is shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, k])

  const roles = (role: PlacedNote['role']) => placed.filter((p) => p.role === role).length
  const label =
    `Piano roll: ${placed.length} notes, ${roles('chord')} chord tones, ${roles('scale')} scale tones, ` +
    `${roles('outside')} outside. ${marks.filter((m) => m.landed).length} of ${marks.length} changes landed.` +
    (best === null ? '' : ` Best moment: bars ${best + 1}–${best + 2}.`) +
    (flags.length ? ` No breath for 4 bars from bar ${flags.map((f) => f + 1).join(', ')}.` : '')
  // Rows are named as the chords spell what was played, the rest for the key.
  const spelled = [{ note: take.key.tonic, degree: '1' }, ...placed]
  const sharp = (midi: number) => Note.fromMidiSharps(midi).includes('#')

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-2">
        {play ? (
          <Button icon={<Icon name="stop" />} onClick={stop}>
            Stop playback
          </Button>
        ) : (
          <Button icon={<Icon name="play" />} onClick={() => playFrom(0)}>
            Play the take
          </Button>
        )}
        {best !== null && (
          <Button icon={<Icon name="play" />} onClick={() => playFrom(best)}>
            Play the best moment
          </Button>
        )}
      </div>
      <p className="text-sm text-muted">
        Filled: chord tone · hollow: scale tone · ring: outside. Tap a bar to play from there.
      </p>
      <div className="flex border-y border-line">
        <svg
          width={GUTTER * k}
          height={height * k}
          viewBox={`0 0 ${GUTTER} ${height}`}
          aria-hidden
          className="block shrink-0 border-r border-line"
        >
          {rows.map((midi) => (
            <g key={midi}>
              {sharp(midi) && (
                <rect x={0} y={y(midi) - ROW / 2} width={GUTTER} height={ROW} className="fill-sunk" />
              )}
              <text
                x={GUTTER - 6}
                y={y(midi) + 4}
                fontSize={11.5}
                textAnchor="end"
                fontWeight={midi % 12 === 0 ? 800 : 600}
                className={sharp(midi) ? 'fill-muted' : 'fill-ink'}
              >
                {music(heardName(midi, spelled))}
              </text>
            </g>
          ))}
        </svg>
        <div ref={scroller} className="min-w-0 flex-1 overflow-x-auto [contain:inline-size]">
          <svg
            width={width * k}
            height={height * k}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={label}
            className="block"
          >
            {rows.map(
              (midi) =>
                sharp(midi) && (
                  <rect
                    key={midi}
                    x={0}
                    y={y(midi) - ROW / 2}
                    width={width}
                    height={ROW}
                    className="fill-sunk"
                    pointerEvents="none"
                  />
                ),
            )}
            {take.bars.map((_, i) => (
              <g key={i}>
                <rect
                  x={barX(i)}
                  y={0}
                  width={BAR_W}
                  height={height}
                  fill="transparent"
                  className="cursor-pointer"
                  onClick={() => playFrom(i)}
                />
                {Array.from({ length: take.feel.beats }, (_, b) => (
                  <line
                    key={b}
                    x1={barX(i + b / take.feel.beats)}
                    x2={barX(i + b / take.feel.beats)}
                    y1={TOP - 6}
                    y2={height - BOTTOM}
                    className={b ? 'stroke-line' : 'stroke-rule'}
                    strokeWidth={b ? 0.75 : 1.25}
                    pointerEvents="none"
                  />
                ))}
              </g>
            ))}
            {/* Final barline: thin then thick. */}
            <g className="stroke-ink" pointerEvents="none">
              <line x1={end - 5} x2={end - 5} y1={TOP - 6} y2={height - BOTTOM} strokeWidth={1} />
              <line x1={end - 1.5} x2={end - 1.5} y1={TOP - 6} y2={height - BOTTOM} strokeWidth={3} />
            </g>
            {best !== null && (
              <g pointerEvents="none" className="fill-ink stroke-ink">
                <path d={`M${barX(best) + 3} 20V11H${barX(best + 2) - 3}V20`} fill="none" strokeWidth={1.5} />
                <rect
                  x={barX(best + 1) - 46}
                  y={4}
                  width={92}
                  height={14}
                  className="fill-bg"
                  stroke="none"
                />
                <text
                  x={barX(best + 1)}
                  y={15}
                  fontSize={12}
                  fontWeight={800}
                  textAnchor="middle"
                  stroke="none"
                >
                  Best moment
                </text>
              </g>
            )}
            {marks.map((m, i) => {
              const at = x(m.change.time)
              return (
                <g key={i} pointerEvents="none" className={m.landed ? 'fill-ink stroke-ink' : 'fill-muted'}>
                  {m.landed && (
                    <path
                      d={`M${at + 4} 30.5l3 3 6-7`}
                      fill="none"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  )}
                  <text x={at + 18} y={35} fontSize={14} fontWeight={700} stroke="none">
                    {music(m.change.chord.symbol)}
                  </text>
                </g>
              )
            })}
            {placed.map((p, i) => {
              const s = INTERVAL_STYLE[p.role === 'outside' ? 'altered' : intervalRole(p.degree)]
              const x0 = x(p.start)
              return (
                <g key={i} pointerEvents="none">
                  <rect
                    x={x0}
                    y={y(p.midi) - 3}
                    width={Math.max(4, x(p.end) - x0)}
                    height={6}
                    rx={1}
                    fill={s.color}
                    opacity={0.35}
                  />
                  <RollMarker x={x0} y={y(p.midi)} note={p} />
                  <text
                    x={x0 + r + 3}
                    y={y(p.midi) - r - 1}
                    fontSize={12}
                    fontWeight={700}
                    className="fill-ink tabular-nums"
                  >
                    {music(p.degree)}
                  </text>
                </g>
              )
            })}
            {flags.map((f) => (
              <g key={f} pointerEvents="none">
                <line
                  x1={barX(f) + 4}
                  x2={barX(f + 4) - 4}
                  y1={height - BOTTOM + 4}
                  y2={height - BOTTOM + 4}
                  className="stroke-muted"
                  strokeDasharray="4 3"
                />
                <text
                  x={barX(f + 2)}
                  y={height - 5}
                  fontSize={12}
                  fontWeight={600}
                  textAnchor="middle"
                  className="fill-muted"
                >
                  No breath for 4 bars
                </text>
              </g>
            ))}
            {t !== null && (
              <line x1={x(t)} x2={x(t)} y1={0} y2={height} className="stroke-ink" strokeWidth={2} />
            )}
          </svg>
        </div>
      </div>
    </div>
  )
}
