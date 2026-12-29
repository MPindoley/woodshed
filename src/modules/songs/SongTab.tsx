import { memo, useCallback, useMemo } from 'react'
import { FretMarker } from '../../fretboard/FretMarker'
import { NoteMarks, StrokeMark } from '../../fretboard/TabStaff'
import type { Song, SongBeat, SongTrack } from '../../theory/song'
import { Rest, Rhythm, STEM, TUPLET } from './Rhythm'
import { SheetView, type SheetLine } from './SheetView'
import { layOut, nextOnString, onsets, tabNote, voicesOf, type BarNeed, type LaidBar } from './sheet'
import { SongNotation } from './SongNotation'
import { usePhone } from '../../ui/usePhone'
import type { SongSpot } from './useSong'

/** What a track's sheet draws. */
export interface SheetProps {
  song: Song
  /** Its place in `song.tracks`. */
  track: number
  /** The written bars to draw: from, and to (not included). */
  range: readonly [number, number]
  spot: SongSpot | null
  /** The written bars in the order they play, and whether it goes round again after the last. */
  order: readonly number[]
  again: boolean
  /** The bar tapped to start a loop, waiting for the last. */
  picked?: number
  onBar?: (bar: number) => void
}

/** Room for a repeat's sign, and for the meter's figures. */
const REPEAT = 14
const meterRoom = (time: Song['bars'][number]['time']) => 15 + 11 * String(Math.max(...time)).length
/** The degrees under the staff are the neck's markers, smaller; under this room a column can't hold one. */
const DEGREE = 0.7
const DEGREE_ROW = 23
const DEGREE_ROOM = 19

const sizes = (phone: boolean) => (phone ? { gap: 14, font: 14 } : { gap: 16, font: 16 })
/** About what a fret takes: digits, or digits in parentheses. */
const textWidth = (text: string, font: number) =>
  (text.length - (text.startsWith('(') ? 0.8 : 0)) * font * 0.62

/** The meter is written on the first bar drawn, and where it changes. */
const showsMeter = (song: Song, bar: number, from: number) =>
  bar === from || String(song.bars[bar]!.time) !== String(song.bars[bar - 1]!.time)

function needs(song: Song, track: SongTrack, [from, to]: readonly [number, number], font: number): BarNeed[] {
  return song.bars.slice(from, to).map((b, i) => {
    const bar = from + i
    return {
      bar,
      lead: 10 + (b.open ? REPEAT : 0) + (showsMeter(song, bar, from) ? meterRoom(b.time) : 0),
      trail: 6 + (b.close ? REPEAT : 0),
      starts: i > 0 && !!b.section,
      cols: onsets(track.bars[bar] ?? [], b.time).map(({ at, dur, beats }) => {
        const notes = beats.flatMap((x) => x.notes).map((n) => tabNote(n, at, track.capo))
        const text = Math.max(8, ...notes.map((n) => textWidth(n.text, font)))
        const moves = notes.some((n) => n.slur || n.bend || n.release || n.vibrato)
        return { at, dur, need: text + 2 + (moves ? 10 : 0) }
      }),
    }
  })
}

/** The degrees shown under an onset: a single note's or a double stop's (the number over the bar says a chord). */
const degreesOf = (beats: readonly SongBeat[]) => {
  const notes = beats.flatMap((b) => b.notes).filter((n) => !n.tied && !n.tech.includes('mute'))
  return notes.length > 2 ? [] : notes.sort((a, b) => a.string - b.string).map((n) => n.degree)
}

/** Whether each column of the bar has room for a degree; on a busier bar the frets come first. */
const roomy = (b: LaidBar) => b.cols.every((c) => c.w >= DEGREE_ROOM)

/** Whether the track has a second voice: then the first one's rhythm stands over the staff, all the way through. */
const inVoices = ({ bars }: SongTrack) =>
  new Set(bars.flatMap((b) => b.filter((x) => x.notes.length).map((x) => x.voice))).size > 1

/** Where everything on a line's staff goes, from its top down. */
function plan(song: Song, track: SongTrack, bars: LaidBar[], gap: number, two: boolean) {
  const beats = bars.flatMap((b) => track.bars[b.bar] ?? [])
  const notes = beats.flatMap((b) => b.notes)
  const marked = notes.some((n) => n.bend || n.tech.includes('vibrato'))
  const slurs = notes.some((n) => n.string === 1 && n.tech.length)
  const tuplet = beats.some((b) => b.tuplet)
  const strokes = beats.some((b) => b.stroke) ? 28 : 0
  const rhythm = STEM + 9 + (tuplet ? TUPLET : 0)
  const strings = track.tuning?.strings.length ?? 6
  const staff = Math.max(18, strokes + (marked ? 42 : slurs ? 28 : strokes ? 8 : 0) + (two ? rhythm : 0))
  const bottom = staff + (strings - 1) * gap
  const rows = Math.max(
    0,
    ...bars
      .filter(roomy)
      .flatMap((b) =>
        onsets(track.bars[b.bar] ?? [], song.bars[b.bar]!.time).map((o) => degreesOf(o.beats).length),
      ),
  )
  const degrees = bottom + rhythm + 14
  return { strings, staff, bottom, strokes, degrees, height: bottom + rhythm + rows * DEGREE_ROW }
}

/** Bar lines, repeat signs and the meter. */
function Frame(props: {
  song: Song
  b: LaidBar
  from: number
  top: number
  bottom: number
  /** Whether it opens its line, and whether it ends it. */
  first: boolean
  last: boolean
}) {
  const { song, b, from, top, bottom, first, last } = props
  const bar = song.bars[b.bar]!
  const meter = showsMeter(song, b.bar, from)
  const mid = (top + bottom) / 2
  const dots = (bottom - top) / 6
  const line = (x: number, width: number) => (
    <path d={`M${x} ${top}V${bottom}`} stroke="currentColor" strokeWidth={width} />
  )
  const pair = (x: number) => (
    <>
      <circle cx={x} cy={mid - dots} r={2.2} fill="currentColor" />
      <circle cx={x} cy={mid + dots} r={2.2} fill="currentColor" />
    </>
  )
  const open = b.x + (meter ? meterRoom(bar.time) : 0)
  const end = b.x + b.w
  const size = Math.min(26, (bottom - top) * 0.42)
  return (
    <g>
      {(first || !song.bars[b.bar - 1]!.close) && line(b.x + 0.75, 1.5)}
      {meter &&
        bar.time.map((n, i) => (
          <text
            key={i}
            x={b.x + 1 + meterRoom(bar.time) / 2}
            y={mid + (i ? size * 0.86 : -size * 0.14)}
            textAnchor="middle"
            fontSize={size}
            className="fill-ink font-extrabold"
          >
            {n}
          </text>
        ))}
      {bar.open && (
        <>
          {line(open + 2, 4)}
          {line(open + 7, 1.5)}
          {pair(open + 12)}
        </>
      )}
      {bar.close ? (
        <>
          {pair(end - 12)}
          {line(end - 7, 1.5)}
          {line(end - 2, 4)}
        </>
      ) : b.bar === song.bars.length - 1 ? (
        <>
          {line(end - 7, 1.5)}
          {line(end - 2, 4)}
        </>
      ) : (
        last && line(end - 0.75, 1.5)
      )}
    </g>
  )
}

/** The staff of one line: strings, frets and their marks, rests, the rhythm and the degrees. */
const TabLine = memo(function TabLine(props: {
  song: Song
  track: SongTrack
  from: number
  two: boolean
  line: SheetLine
}) {
  const { song, track, from, two, line } = props
  const { gap, font } = sizes(usePhone())
  const p = plan(song, track, line.bars, gap, two)
  const end = line.bars.at(-1)!
  const width = end.x + end.w
  const y = (string: number) => p.staff + (string - 1) * gap
  const middle = (p.staff + p.bottom) / 2
  const xOf = (bar: number, at: number) =>
    line.bars.find((b) => b.bar === bar)?.cols.find((c) => c.at === at)?.x
  return (
    <svg width={width} height={p.height} className="block overflow-visible text-ink">
      {Array.from({ length: p.strings }, (_, i) => (
        <path key={i} d={`M0 ${y(i + 1)}H${width}`} className="stroke-rule" />
      ))}
      {line.bars.map((b, i) => (
        <Frame
          key={b.bar}
          song={song}
          b={b}
          from={from}
          top={p.staff}
          bottom={p.bottom}
          first={!i}
          last={i === line.bars.length - 1}
        />
      ))}
      {line.bars.map((b) => {
        const beats = track.bars[b.bar] ?? []
        const { time } = song.bars[b.bar]!
        const voices = voicesOf(beats)
        const x = new Map(b.cols.map((c) => [c.at, c]))
        return (
          <g key={b.bar}>
            {beats.flatMap((beat) =>
              beat.notes.map((n) => {
                const t = tabNote(n, beat.at, track.capo)
                const c = x.get(beat.at)!
                const w = Math.min(c.w, 34)
                if (t.slur) {
                  const next = nextOnString(track.bars, b.bar, beat.at, n.string)
                  const to = next ? (xOf(next.bar, next.at) ?? width) : c.x + 26
                  t.slur.to = (to - c.x) / w
                }
                const marks = (
                  <NoteMarks
                    n={t}
                    x={c.x}
                    w={w}
                    y={y(n.string)}
                    top={p.strokes + 18}
                    end={Math.max(width - 2, c.x + 16)}
                  />
                )
                if (!t.text) {
                  // Tied inside the bar: no fret again, a curve from the one that rings on.
                  const before = b.cols[b.cols.indexOf(c) - 1]
                  const under = y(n.string) + 6
                  const digits = textWidth(String(n.fret - (track.capo ?? 0)), font)
                  return (
                    <g key={`${beat.voice}-${beat.at}-${n.string}`}>
                      {before && (
                        <path
                          d={`M${before.x + digits / 2 + 1} ${under}Q${(before.x + c.x) / 2} ${under + 7} ${c.x} ${under}`}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth={1.4}
                        />
                      )}
                      {marks}
                    </g>
                  )
                }
                const wide = textWidth(t.text, font) + 2
                return (
                  <g key={`${beat.voice}-${beat.at}-${n.string}`}>
                    {marks}
                    <rect
                      x={c.x - wide / 2}
                      y={y(n.string) - gap / 2 + 0.5}
                      width={wide}
                      height={gap - 1}
                      className="fill-bg"
                    />
                    <text
                      x={c.x}
                      y={y(n.string) + font * 0.35}
                      textAnchor="middle"
                      fontSize={font}
                      className="fill-ink font-bold"
                    >
                      {t.text}
                    </text>
                  </g>
                )
              }),
            )}
            {!beats.length && (
              <Rest x={(b.cols[0]!.x + b.x + b.w) / 2} y={middle} beat={{ value: 1, dots: 0 }} />
            )}
            {beats
              .filter((beat) => !beat.notes.length)
              .map((beat) => (
                <Rest
                  key={`${beat.voice}-${beat.at}`}
                  // A whole bar's rest stands in the middle of its bar.
                  x={beats.length === 1 ? (b.cols[0]!.x + b.x + b.w) / 2 : x.get(beat.at)!.x}
                  y={
                    voices.length < 2
                      ? middle
                      : beat.voice === voices[0]![0]!.voice
                        ? y(1) + gap
                        : p.bottom - gap
                  }
                  beat={beat}
                />
              ))}
            {voices.map((v, k) => (
              <Rhythm
                key={k}
                beats={v}
                time={time}
                xs={v.map((beat) => x.get(beat.at)!.x)}
                y={two && !k ? p.staff - 9 : p.bottom + 9}
                up={two && !k}
              />
            ))}
            {beats.map(
              (beat) =>
                beat.stroke && (
                  <StrokeMark
                    key={`${beat.voice}-${beat.at}`}
                    x={x.get(beat.at)!.x}
                    y={19}
                    up={beat.stroke === 'up'}
                  />
                ),
            )}
            {roomy(b) &&
              onsets(beats, time).flatMap((o) =>
                degreesOf(o.beats).map((d, j) => {
                  const c = x.get(o.at)!
                  const scale = Math.min(DEGREE, (c.w - 1) / 30)
                  return (
                    <g
                      key={`${o.at}-${j}`}
                      transform={`translate(${c.x} ${p.degrees + j * DEGREE_ROW}) scale(${scale})`}
                    >
                      <FretMarker x={0} y={0} degree={d} text={d} named />
                    </g>
                  )
                }),
              )}
          </g>
        )
      })}
    </svg>
  )
})

/** A track as tab: any meter, chord numbers over it, its rhythm and degrees under it; it follows `spot`. */
export function SongTab(props: SheetProps) {
  const { song, track: place, range } = props
  const track = song.tracks[place]
  const [from, to] = range
  const two = useMemo(() => !!track && inVoices(track), [track])
  const lay = useCallback(
    (room: number, phone: boolean): SheetLine[] => {
      if (!track) return []
      const { gap, font } = sizes(phone)
      return layOut(needs(song, track, [from, to], font), room).map((bars) => ({
        bars,
        body: plan(song, track, bars, gap, two).height,
      }))
    },
    [song, track, from, to, two],
  )
  const draw = useCallback(
    (line: SheetLine) => <TabLine song={song} track={track!} from={from} two={two} line={line} />,
    [song, track, from, two],
  )
  if (track?.kind !== 'strings') return <SongNotation {...props} />
  return <SheetView {...props} kind="Tab" lay={lay} draw={draw} />
}
