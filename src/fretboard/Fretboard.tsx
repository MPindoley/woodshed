import {
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { Note } from 'tonal'
import { audio, playNotes, pluck } from '../audio/pluck'
import { fingers } from '../theory/fingering'
import { midiAt } from '../theory/fretboard'
import { intervalName } from '../theory/intervals'
import type { FretNote } from '../theory/types'
import { HintContext, useNeck, useSettings, type LabelMode } from '../ui/settings'
import { BoardBar } from './BoardBar'
import { FretMarker, R } from './FretMarker'
import { neckLayout, scrollToShow } from './geometry'
import { NeckArt } from './NeckArt'

export interface Cell {
  string: number
  fret: number
}

export interface MoveLine {
  from: Cell
  to: Cell
  label: string
}

export interface FretboardProps {
  notes: FretNote[]
  /** Faded context notes: the previous chord, or scale notes around a shape. */
  ghosts?: FretNote[]
  /** Dashed accent halos: an overlapping shape, common tones, a changed mode degree. */
  rings?: Cell[]
  lines?: MoveLine[]
  /** Spotlight these frets and dim the rest. */
  window?: [number, number]
  /** What the board shows, for screen readers. */
  label: string
}

const same = (a: Cell, b: Cell) => a.string === b.string && a.fret === b.fret

const labelFor = (mode: LabelMode, n: FretNote, finger?: number) =>
  ({
    notes: n.note,
    degrees: n.degree,
    intervals: intervalName(n.degree),
    fingers: finger === undefined ? '' : String(finger),
    none: '',
  })[mode]

export function Fretboard({ notes, ghosts = [], rings = [], lines = [], window, label }: FretboardProps) {
  const { labels, hint: chosen, leftHanded, wood } = useSettings()
  const hint = useContext(HintContext) ?? chosen
  const { tuning, frets, capo } = useNeck()
  const strings = tuning.strings.length
  const n = useMemo(() => neckLayout(frets, strings, leftHanded), [frets, strings, leftHanded])
  const svg = useRef<SVGSVGElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  // A touch waits to see whether it is a tap (play), a drag across strings (path) or a swipe (scroll, plays nothing).
  const touch = useRef<Cell | null>(null)
  const pulseId = useRef(0)
  const raf = useRef(0)
  const [path, setPath] = useState<Cell[]>([])
  const [pulse, setPulse] = useState<(Cell & { id: number }) | null>(null)
  const [cursor, setCursor] = useState<Cell>({ string: 1, fret: capo })
  const [focused, setFocused] = useState(false)
  const [said, setSaid] = useState('')
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // Phone strip: bring the notes in play (or the drill's window) into view when they fit on screen. Keyed on the
  // fret span, not the notes array, so a re-render never pulls the strip back from where the player swiped it.
  const span_ =
    window ??
    (notes.length ? [Math.min(...notes.map((x) => x.fret)), Math.max(...notes.map((x) => x.fret))] : null)
  const span = span_ && `${span_[0]}:${span_[1]}:${window ? 'window' : 'notes'}`
  useEffect(() => {
    const el = strip.current
    if (!span || !el || el.scrollWidth <= el.clientWidth) return
    const [a, to, from] = span.split(':') as [string, string, string]
    const scale = el.scrollWidth / n.width
    let b = Number(to)
    // A drill's window wider than the screen: show as much of it as fits, from its lowest fret.
    while (
      from === 'window' &&
      b > +a &&
      (Math.abs(n.noteX(b) - n.noteX(+a)) + 4 * R) * scale > el.clientWidth
    )
      b--
    const xs = [n.noteX(+a), n.noteX(b)]
    const left = scrollToShow(
      (Math.min(...xs) - 2 * R) * scale,
      (Math.max(...xs) + 2 * R) * scale,
      el.clientWidth,
      el.scrollLeft,
    )
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (left !== null) el.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' })
  }, [span, n])

  const midi = (c: Cell) => midiAt(tuning, c.string, c.fret)
  const flash = (c: Cell) => setPulse({ ...c, id: ++pulseId.current })
  const play = (c: Cell) => {
    pluck(midi(c))
    flash(c)
    const spelled = notes.find((x) => same(x, c))?.note ?? Note.pitchClass(Note.fromMidiSharps(midi(c)))
    setSaid(`${spelled}, string ${c.string}, fret ${c.fret - capo}`)
  }
  const playBack = (cells: Cell[]) => {
    const times = playNotes(cells.map(midi), 0.2)
    const { ctx } = audio()
    let i = 0
    // Pulses follow the audio clock, so the eye and the ear agree.
    const tick = () => {
      while (i < times.length && ctx.currentTime >= times[i]!) flash(cells[i++]!)
      if (i < times.length) raf.current = requestAnimationFrame(tick)
    }
    cancelAnimationFrame(raf.current)
    raf.current = requestAnimationFrame(tick)
  }

  const toCell = (e: PointerEvent) => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse())
    return n.cellAt(p.x, p.y)
  }
  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    const c = toCell(e)
    if (c.fret < capo) return
    if (e.pointerType === 'touch') return void (touch.current = c)
    e.currentTarget.setPointerCapture(e.pointerId)
    dragging.current = true
    setPath([c])
    play(c)
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!touch.current && !dragging.current) return
    const c = toCell(e)
    const start = touch.current
    if (start && !same(start, c)) {
      // Across the strings (a sideways swipe scrolls instead, and cancels the pointer first).
      touch.current = null
      dragging.current = true
      setPath([start])
      play(start)
    }
    if (!dragging.current) return
    setPath((p) => (c.fret < capo || same(p.at(-1)!, c) ? p : [...p, c]))
  }
  const onPointerUp = () => {
    if (touch.current) play(touch.current)
    touch.current = null
    dragging.current = false
    if (path.length > 1) playBack(path)
    else setPath([])
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const dir = leftHanded ? -1 : 1
    const moves: Record<string, [number, number]> = {
      ArrowRight: [0, dir],
      ArrowLeft: [0, -dir],
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
    }
    const move = moves[e.key]
    if (!move && e.key !== 'Enter') return
    e.preventDefault()
    e.stopPropagation()
    if (!move) return play(cursor)
    setCursor((c) => ({
      string: Math.min(strings, Math.max(1, c.string + move[0])),
      fret: Math.min(frets, Math.max(capo, c.fret + move[1])),
    }))
  }

  const show = hint !== 'hidden'
  const text = hint === 'full' ? labels : 'none'
  const fade = hint === 'ghost' ? 0.3 : 1
  const inView = (c: Cell) => !window || (c.fret >= window[0] && c.fret <= window[1])
  const finger = labels === 'fingers' ? fingers(notes, window?.[0], capo) : []
  const at = (c: Cell) => ({ x: n.noteX(c.fret), y: n.stringY(c.string) })

  return (
    <div className="flex flex-col gap-2">
      <BoardBar />
      <div ref={strip} className="phone:overflow-x-auto phone:overscroll-x-contain">
        <svg
          ref={svg}
          viewBox={`0 0 ${n.width} ${n.height}`}
          role="application"
          aria-roledescription="fretboard"
          aria-label={`${label}. Arrow keys move, Enter plays.`}
          tabIndex={0}
          className="w-full touch-none select-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent phone:h-[clamp(150px,30dvh,220px)] phone:w-auto phone:max-w-none phone:touch-pan-x"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            touch.current = null
            dragging.current = false
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          <NeckArt n={n} frets={frets} strings={strings} capo={capo} wood={wood} window={window} />
          {show &&
            lines.map((l) => {
              const [a, b] = [at(l.from), at(l.to)]
              return (
                <g key={`${l.from.string}:${l.from.fret}>${l.to.fret}`}>
                  <line
                    {...{ x1: a.x, y1: a.y, x2: b.x, y2: b.y }}
                    pathLength={1}
                    className="draw"
                    stroke="var(--color-accent)"
                    strokeWidth={3}
                    strokeLinecap="round"
                  />
                  <text
                    x={(a.x + b.x) / 2}
                    y={(a.y + b.y) / 2 - 10}
                    textAnchor="middle"
                    fontSize={13}
                    fontWeight={700}
                    fill="var(--color-accent)"
                    stroke="var(--color-bg)"
                    strokeWidth={4}
                    paintOrder="stroke"
                  >
                    {l.label}
                  </text>
                </g>
              )
            })}
          {show &&
            rings.map((c) => (
              <circle
                key={`r${c.string}:${c.fret}`}
                {...{ cx: at(c).x, cy: at(c).y }}
                r={R + 5}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth={3}
                strokeDasharray="5 3"
              />
            ))}
          {show &&
            ghosts.map((g) => (
              <FretMarker
                key={`g${g.string}:${g.fret}`}
                {...at(g)}
                degree={g.degree}
                text={labels === 'fingers' ? '' : labelFor(text, g)}
                opacity={0.55 * fade * (inView(g) ? 1 : 0.5)}
              />
            ))}
          {show &&
            notes.map((x, i) => (
              <FretMarker
                key={`${x.string}:${x.fret}`}
                {...at(x)}
                degree={x.degree}
                text={labelFor(text, x, finger[i])}
                opacity={fade * (inView(x) ? 1 : 0.25)}
              />
            ))}
          {path.length > 1 && (
            <polyline
              points={path.map((c) => `${at(c).x},${at(c).y}`).join(' ')}
              fill="none"
              stroke="var(--color-ink)"
              strokeOpacity={0.7}
              strokeWidth={3}
              strokeLinejoin="round"
            />
          )}
          {pulse && (
            <circle
              key={pulse.id}
              className="pulse"
              {...{ cx: at(pulse).x, cy: at(pulse).y }}
              r={R + 3}
              fill="none"
              stroke="var(--color-ink)"
              strokeWidth={3}
            />
          )}
          {focused && (
            <rect
              x={at(cursor).x - R - 5}
              y={at(cursor).y - R - 5}
              width={2 * R + 10}
              height={2 * R + 10}
              rx={4}
              fill="none"
              stroke="var(--color-accent)"
              strokeWidth={2}
              strokeDasharray="4 3"
            />
          )}
        </svg>
      </div>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </div>
  )
}
