import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { barTicks, QUARTER, type Song, type SongBar } from '../../theory/song'
import { music } from '../../ui/music'
import { usePhone } from '../../ui/usePhone'
import { numberedFrom, useHarmony } from '../harmony/store'
import { ChordMark } from './ChordMark'
import { scrollerOf, useFollow } from './follow'
import { barWords, shownChords, xAt, type LaidBar, type ShownChord } from './sheet'
import { beatOf, comingUp } from './loop'
import type { SheetProps } from './SongTab'

/** A line of the sheet: its bars, and the height its staff takes. */
export interface SheetLine {
  bars: LaidBar[]
  body: number
}

/** Heights over the staff: section names and tempos, ending brackets, chords. */
const MARKS = 30
const ENDS = 20
const CHORDS = 30
/** Under the staff, for the heavy foot of the beat that sounds. */
const FOOT = 8
/** Rough widths of a letter of a chord's number and of its name, to see whether the name fits too. */
const NUMBER = 10
const LETTER = 7.5

/** What stands over a line's staff, and how far down each row starts. */
function rowsOf(song: Song, bars: LaidBar[]) {
  const all = bars.map((b) => song.bars[b.bar]!)
  const ends = all.some((b) => b.section || b.bpm) || bars[0]!.bar === 0 ? MARKS : 0
  const chords = ends + (all.some((b) => b.endings || (b.close ?? 0) > 2) ? ENDS : 0)
  return { ends, chords, staff: chords + (song.bars.some((b) => b.chords.length || b.silent) ? CHORDS : 0) }
}

/**
 * The chords where they change. Where the eye or the music jumps to (the first bar drawn, a section, a repeat, an
 * ending) the one that goes on into the bar is written again.
 */
function changes(song: Song, shown: ShownChord[][], [from, to]: readonly [number, number]) {
  let last = shown.slice(0, from).flat().at(-1)
  return shown.slice(from, to).map((chords, i) => {
    const bar = song.bars[from + i]!
    const before = song.bars[from + i - 1]
    const ending = bar.endings && bar.endings.join() !== before?.endings?.join()
    const fresh = !i || !!bar.section || !!bar.open || !!before?.close || !!ending
    const all = [...chords]
    if (fresh && last && all[0]?.at !== 0 && !bar.silent)
      all.unshift({ at: 0, number: last.number, symbol: last.symbol })
    const out = all.filter((c, k) => (fresh && !k) || c.hit || c.number !== (all[k - 1] ?? last)?.number)
    last = bar.silent ? undefined : (all.at(-1) ?? last)
    return out
  })
}

/** The tempo in the meter's own beat: a dotted quarter in 6/8. */
const Tempo = ({ bpm, time }: { bpm: number; time: SongBar['time'] }) => (
  <span className="inline-flex items-center gap-1 text-sm font-semibold">
    <svg aria-hidden viewBox="0 0 11 16" className="h-4 w-[11px]" fill="currentColor">
      <ellipse cx={3.2} cy={13} rx={3.2} ry={2.3} transform="rotate(-20 3.2 13)" />
      <path d="M5.4 0h1.2v12.6H5.4Z" />
      {beatOf(time) > 1 && <circle cx={9.4} cy={12.6} r={1.2} />}
    </svg>
    = {Math.round(bpm / beatOf(time))}
  </span>
)

/** Section names, tempos, ending brackets, repeats of three or more, the bars' numbers and the chords, over one line's staff. */
function Over({ song, bars, chords }: { song: Song; bars: LaidBar[]; chords: ShownChord[][] }) {
  const rows = rowsOf(song, bars)
  return bars.map((b, i) => {
    const bar = song.bars[b.bar]!
    const bpm = bar.bpm ?? (b.bar ? undefined : song.bpm)
    const same = (n: number) => String(song.bars[n]?.endings) === String(bar.endings)
    const opens = b.bar === 0 || !same(b.bar - 1) || !!song.bars[b.bar - 1]!.close
    const marks = chords[i]!
    return (
      <div key={b.bar} className="absolute inset-y-0" style={{ left: b.x, width: b.w }}>
        {(bar.section || bpm) && (
          <span className="absolute top-0 left-0 flex items-center gap-3 whitespace-nowrap">
            {bar.section && (
              <span className="border border-ink bg-bg px-1.5 text-base leading-6 font-extrabold">
                {bar.section}
              </span>
            )}
            {bpm && <Tempo bpm={bpm} time={bar.time} />}
          </span>
        )}
        {bar.endings && (
          <span
            className={`absolute left-0.5 right-1 h-4 border-t-[1.5px] border-ink pl-1.5 text-sm leading-tight font-bold ${opens ? 'border-l-[1.5px]' : ''} ${bar.close ? 'border-r-[1.5px]' : ''}`}
            style={{ top: rows.ends }}
          >
            {opens && `${bar.endings.join(', ')}.`}
          </span>
        )}
        {(bar.close ?? 0) > 2 && (
          <span className="absolute right-2 bg-bg pl-1 text-sm font-bold" style={{ top: rows.ends + 1 }}>
            ×{bar.close}
          </span>
        )}
        <span className="absolute left-1 text-xs font-semibold text-muted" style={{ top: rows.staff - 2 }}>
          {b.bar + 1}
        </span>
        {bar.silent && (
          <span
            className="absolute left-2 text-base leading-7 font-extrabold whitespace-nowrap"
            style={{ top: rows.chords }}
          >
            N.C.
          </span>
        )}
        {marks.map((c, k) => {
          const left = Math.max(2, xAt(b, c.at) - b.x - 6)
          const next = marks[k + 1]
          const room = (next ? xAt(b, next.at) - b.x - 6 : b.w) - left
          const width = (c.number.length + (c.hit ? 2 : 0)) * NUMBER
          return (
            <span
              key={k}
              className="absolute flex h-7 items-center gap-1.5 leading-none whitespace-nowrap"
              style={{ top: rows.chords, left }}
            >
              <span className="text-lg font-extrabold">
                <ChordMark chord={c} />
              </span>
              {width + 6 + c.symbol.length * LETTER < room && (
                <span className="text-sm font-semibold text-muted">{music(c.symbol)}</span>
              )}
            </span>
          )
        })}
      </div>
    )
  })
}

/** Whether an element is on the screen or within a screen of it. */
function useNear(first: boolean) {
  const ref = useRef<HTMLDivElement>(null)
  const [near, setNear] = useState(first)
  useEffect(() => {
    const el = ref.current!
    const seen = new IntersectionObserver((all) => setNear(all.at(-1)!.isIntersecting), {
      root: scrollerOf(el),
      rootMargin: '100% 0px',
    })
    seen.observe(el)
    return () => seen.disconnect()
  }, [])
  return [ref, near] as const
}

interface LineProps {
  song: Song
  line: SheetLine
  chords: ShownChord[][]
  draw: (line: SheetLine) => ReactNode
  onBar?: (bar: number) => void
  onFocus: (bar: number | null) => void
  /** The bar tapped to start a loop, when it is in this line. */
  picked?: number
}

/** All of a line that stays put while it plays. */
const Still = memo(function Still({ song, line, chords, draw, onBar, onFocus, picked }: LineProps) {
  const { staff } = rowsOf(song, line.bars)
  return (
    <>
      <div aria-hidden>
        <Over song={song} bars={line.bars} chords={chords} />
        <div className="absolute left-0" style={{ top: staff }}>
          {draw(line)}
        </div>
      </div>
      {onBar &&
        line.bars.map((b) => (
          <button
            key={b.bar}
            type="button"
            aria-label={`Bar ${b.bar + 1}${song.bars[b.bar]!.section ? `, ${song.bars[b.bar]!.section}` : ''}`}
            aria-pressed={b.bar === picked}
            onClick={() => onBar(b.bar)}
            onFocus={() => onFocus(b.bar)}
            onBlur={() => onFocus(null)}
            className={`absolute inset-y-0 rounded-sm transition-colors duration-150 hover:bg-ink/[0.05] ${b.bar === picked ? 'border-2 border-ink' : ''}`}
            style={{ left: b.x, width: b.w }}
          />
        ))}
    </>
  )
})

/** One line: drawn only near the screen; `here` is the bar that sounds and `col` the onset, in this line. */
const Line = memo(function Line(
  props: LineProps & { first: boolean; room: number; here: number; col: number },
) {
  const { song, line, first, room, here, col, ...rest } = props
  const [ref, near] = useNear(first)
  const rows = rowsOf(song, line.bars)
  const last = line.bars.at(-1)!
  const width = last.x + last.w
  const bar = line.bars.find((b) => b.bar === here)
  const on = bar?.cols[col]
  // A bar too full for the screen scrolls sideways inside its line, with the music.
  useEffect(() => {
    if (on && width > room) ref.current!.scrollLeft = on.x - room / 2
  }, [ref, on, width, room])
  const thick = on && Math.min(on.w, 30)
  return (
    <div
      ref={ref}
      className={`relative ${width > room + 1 ? 'overflow-x-auto overflow-y-hidden' : ''}`}
      style={{ height: rows.staff + line.body + FOOT }}
    >
      {near && <Still song={song} line={line} {...rest} />}
      {bar && (
        <div
          data-here
          className="pointer-events-none absolute bottom-0 rounded-sm border-[2.5px] border-ink"
          style={{ left: bar.x, width: bar.w, top: rows.chords }}
        >
          {thick && (
            <div
              className="absolute bottom-0 border-b-[6px] border-ink bg-ink/10"
              style={{ left: on.x - bar.x - thick / 2 - 2.5, width: thick, top: rows.staff - rows.chords }}
            />
          )}
        </div>
      )}
    </div>
  )
})

/**
 * The page a track's tab or notation is drawn on: lines of bars, what stands over the staff, the bar that sounds,
 * the scrolling. `lay` breaks the bars into lines for a width; `draw` draws a line's staff. Both must keep their
 * identity between renders: only the box moves while the song plays.
 */
export function SheetView(
  props: SheetProps & {
    kind: 'Tab' | 'Notation'
    lay: (room: number, phone: boolean) => SheetLine[]
    draw: (line: SheetLine) => ReactNode
  },
) {
  const { song, track, spot, order, again, picked, onBar, kind, lay, draw } = props
  const [from, to] = props.range
  const phone = usePhone()
  const numbering = useHarmony((h) => h.numbering)
  const box = useRef<HTMLDivElement>(null)
  const [room, setRoom] = useState(0)
  const [focus, setFocus] = useState<number | null>(null)
  useLayoutEffect(() => {
    const ro = new ResizeObserver(([e]) => setRoom(Math.floor(e!.contentRect.width)))
    ro.observe(box.current!)
    return () => ro.disconnect()
  }, [])
  const lines = useMemo(() => (room ? lay(room, phone) : []), [lay, room, phone])
  const chords = useMemo(() => {
    const all = changes(song, shownChords(song, numberedFrom(song.key, numbering)), [from, to])
    return lines.map((l) => l.bars.map((b) => all[b.bar - from]!))
  }, [song, numbering, from, to, lines])

  const here = spot?.bar ?? null
  // In the count-in: where the sheet begins.
  const at =
    here === null ? -1 : lines.findIndex((l) => l.bars.some((b) => b.bar === (here < 0 ? from : here)))
  const mine = here === null ? undefined : lines[at]?.bars.find((b) => b.bar === here)
  const col = mine ? mine.cols.findLastIndex((c) => c.at <= spot!.tick) : -1
  const next =
    at < 0 ? null : comingUp(order, spot!.step, again, (b) => lines[at]!.bars.some((x) => x.bar === b))
  const after = next ? lines.findIndex((l) => l.bars.some((b) => b.bar === next.bar)) : -1
  const ahead = !!mine && !!next?.leaves && spot!.tick >= barTicks(song.bars[mine.bar]!) - QUARTER
  const follow = useFollow(here !== null)
  useEffect(() => {
    const rows = box.current!.children
    if (at >= 0) follow(rows[at]!, rows[after], ahead)
  }, [follow, at, after, here, ahead])

  const said = focus ?? (here !== null && here >= 0 ? here : from)
  const words = useMemo(
    () => (song.bars[said] && song.tracks[track] ? barWords(song, track, said) : []),
    [song, track, said],
  )
  const name = song.tracks[track]?.name
  return (
    // `relative` keeps the words for a screen reader in here: on wide screens they would stretch the page under the app.
    <div
      role="group"
      aria-label={`${kind}: ${name}, bars ${from + 1} to ${to}`}
      className="relative min-w-0 text-ink"
    >
      <div ref={box} className="flex flex-col gap-3 md:gap-5">
        {lines.map((line, i) => (
          <Line
            key={line.bars[0]!.bar}
            song={song}
            line={line}
            chords={chords[i]!}
            draw={draw}
            onBar={onBar}
            onFocus={setFocus}
            picked={line.bars.some((b) => b.bar === picked) ? picked : undefined}
            first={i < 4}
            room={room}
            here={i === at && here !== null ? here : -1}
            col={i === at ? col : -1}
          />
        ))}
      </div>
      <ol aria-label={`Bar ${said + 1} in words`} className="sr-only">
        {words.map((w, i) => (
          <li key={i}>{w}</li>
        ))}
      </ol>
    </div>
  )
}
