import {
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { Note } from 'tonal'
import { heardName } from '../audio/check'
import { audio, playNotes, pluck } from '../audio/pluck'
import { fingers } from '../theory/fingering'
import { midiAt } from '../theory/fretboard'
import { intervalName } from '../theory/intervals'
import type { FretNote, Tuning } from '../theory/types'
import { useRunning } from '../modules/today/running'
import { music } from '../ui/music'
import { HintContext, useNeck, useSettings, type LabelMode } from '../ui/settings'
import { drillTakes } from '../ui/useKeys'
import { BoardBar } from './BoardBar'
import { cellWords } from './cellWords'
import { FretMarker, R } from './FretMarker'
import { gesture, labelSpot, neckLayout, scrollToShow } from './geometry'
import { NeckArt } from './NeckArt'
import { useStrip } from './useStrip'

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
  /** Where the note the mic hears sounds: a solid heavy ring, on top of any dashed one. */
  heard?: Cell[]
  lines?: MoveLine[]
  /** Spotlight these frets and dim the rest. */
  window?: [number, number]
  /** Draw and sound the neck in this tuning, not the one it is set to (material written for standard tuning). */
  tuning?: Tuning
  /** Draw the neck with this capo, not the one it is set to (a song's guitar part has its own). */
  capo?: number
  /** The notes are a drill's answer: a phone scrolls to them, or to their lowest shape when they don't all fit. */
  reveal?: boolean
  /** The string a drill asks about: drawn in heavy ink with its number. */
  asked?: number
  /** What this board writes on its notes, whatever the Neck sheet says (an answer shown by its name). */
  labels?: LabelMode
  /** What the board shows, for screen readers. */
  label: string
  /** One line above the board saying what it shows. */
  caption?: ReactNode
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

export function Fretboard(props: FretboardProps) {
  const {
    notes,
    ghosts = [],
    rings = [],
    heard = [],
    lines = [],
    window,
    reveal,
    asked,
    label,
    caption,
  } = props
  const { labels: chosenLabels, hint: chosen, leftHanded, wood } = useSettings()
  const labels = props.labels ?? chosenLabels
  // Today's routine sets the hint level while a session runs; otherwise the Neck sheet's setting rules.
  const routine = useRunning((s) => s.hint)
  const hint = useContext(HintContext) ?? routine ?? chosen
  const { tuning: set, frets, capo: own } = useNeck()
  const tuning = props.tuning ?? set
  const capo = props.capo ?? own
  const strings = tuning.strings.length
  const n = useMemo(() => neckLayout(frets, strings, leftHanded), [frets, strings, leftHanded])
  const svg = useRef<SVGSVGElement>(null)
  const strip = useStrip(leftHanded)
  const dragging = useRef(false)
  // A touch waits to see whether it is a tap (play), a drag across strings (path) or a swipe (scroll, plays nothing).
  const touch = useRef<{ cell: Cell; x: number; y: number } | null>(null)
  const pulseId = useRef(0)
  const raf = useRef(0)
  const [path, setPath] = useState<Cell[]>([])
  const [pulse, setPulse] = useState<(Cell & { id: number }) | null>(null)
  const [cursor, setCursor] = useState<Cell>({ string: 1, fret: capo })
  const [focused, setFocused] = useState(false)
  const [said, setSaid] = useState('')
  useEffect(() => () => cancelAnimationFrame(raf.current), [])

  // Phone strip: bring the answer, the drill's window or the notes in play into view when they fit on screen. Keyed
  // on the fret span, not the notes array, so a re-render never pulls the strip back from where the player swiped it.
  const answer = reveal && notes.length > 0
  const span_ =
    (!answer && window) ||
    (notes.length ? [Math.min(...notes.map((x) => x.fret)), Math.max(...notes.map((x) => x.fret))] : null)
  const span = span_ && `${span_[0]}:${span_[1]}:${answer || window ? 'trim' : 'whole'}`
  useEffect(() => {
    const el = strip.current
    if (!span || !el || el.scrollWidth <= el.clientWidth) return
    const [a, to, fit] = span.split(':') as [string, string, string]
    const scale = el.scrollWidth / n.width
    let b = Number(to)
    // An answer or a drill's window wider than the screen: show as much of it as fits, from its lowest fret.
    while (fit === 'trim' && b > +a && (Math.abs(n.noteX(b) - n.noteX(+a)) + 4 * R) * scale > el.clientWidth)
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
  }, [span, n, strip])

  const midi = (c: Cell) => midiAt(tuning, c.string, c.fret)
  const flash = (c: Cell) => setPulse({ ...c, id: ++pulseId.current })
  const show = hint !== 'hidden'
  /** Moves the cursor and says what is there; a hidden board gives no degree or shape away. */
  const moveTo = (c: Cell) => {
    setCursor(c)
    const name = Note.pitchClass(heardName(midi(c), show ? notes : []))
    setSaid(cellWords(c, name, show ? notes : [], show ? ghosts : [], capo))
  }
  const play = (c: Cell) => {
    pluck(midi(c))
    flash(c)
    moveTo(c)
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
    if (e.pointerType === 'touch') {
      touch.current = { cell: c, x: e.clientX, y: e.clientY }
      return setPath([])
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    dragging.current = true
    setPath([c])
    play(c)
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!touch.current && !dragging.current) return
    const c = toCell(e)
    const start = touch.current
    if (start) {
      const now = gesture(e.clientX - start.x, e.clientY - start.y)
      if (now === 'swipe') touch.current = null
      if (now === 'drag' && c.string !== start.cell.string) {
        touch.current = null
        dragging.current = true
        setPath([start.cell])
        play(start.cell)
      }
    }
    if (!dragging.current) return
    setPath((p) => (c.fret < capo || same(p.at(-1)!, c) ? p : [...p, c]))
  }
  const onPointerUp = () => {
    if (touch.current) play(touch.current.cell)
    touch.current = null
    dragging.current = false
    if (path.length > 1) playBack(path)
    else setPath([])
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (drillTakes(e.key)) return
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
    moveTo({
      string: Math.min(strings, Math.max(1, cursor.string + move[0])),
      fret: Math.min(frets, Math.max(capo, cursor.fret + move[1])),
    })
  }

  const text = hint === 'full' ? labels : 'none'
  const named = text === 'degrees' || text === 'intervals'
  const faint = hint === 'ghost'
  const inView = (c: Cell) => !window || (c.fret >= window[0] && c.fret <= window[1])
  const finger = labels === 'fingers' ? fingers(notes, window?.[0], capo) : []
  const at = (c: Cell) => ({ x: n.noteX(c.fret), y: n.stringY(c.string) })
  const markers = [...notes, ...ghosts].map(at)

  return (
    <div className="flex flex-col gap-2">
      <BoardBar caption={caption} labels={labels} hint={hint} />
      <div ref={strip} className="strip:overflow-x-auto strip:overscroll-x-contain">
        <svg
          ref={svg}
          viewBox={`0 0 ${n.width} ${n.height}`}
          role="application"
          aria-roledescription="fretboard"
          aria-label={`${music(label)}. Arrow keys move, Enter plays.`}
          tabIndex={0}
          className="w-full touch-none select-none rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ink strip:h-[clamp(150px,30dvh,190px)] strip:w-auto strip:max-w-none strip:touch-pan-x"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            touch.current = null
            dragging.current = false
            setPath([])
          }}
          onKeyDown={onKeyDown}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        >
          <NeckArt
            n={n}
            frets={frets}
            strings={strings}
            capo={capo}
            wood={wood}
            window={window}
            asked={asked}
          />
          {show &&
            lines.map((l) => {
              const [a, b] = [at(l.from), at(l.to)]
              const ends = {
                x1: a.x,
                y1: a.y,
                x2: b.x,
                y2: b.y,
                pathLength: 1,
                strokeLinecap: 'round',
              } as const
              // Cased in the page color, so the move reads apart from the ink string it runs along.
              return (
                <g key={`${l.from.string}:${l.from.fret}>${l.to.fret}`}>
                  <line {...ends} className="draw" stroke="var(--color-bg)" strokeWidth={8} />
                  <line {...ends} className="draw" stroke="var(--color-ink)" strokeWidth={3} />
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
                stroke="var(--color-ink)"
                strokeWidth={2}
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
                named={named}
                ghost
                opacity={(faint ? 0.6 : 1) * (inView(g) ? 1 : 0.5)}
              />
            ))}
          {show &&
            notes.map((x, i) => (
              <FretMarker
                key={`${x.string}:${x.fret}`}
                {...at(x)}
                degree={x.degree}
                text={labelFor(text, x, finger[i])}
                named={named}
                ghost={faint}
                opacity={inView(x) ? 1 : 0.35}
              />
            ))}
          {show &&
            heard.map((c) => (
              <g key={`h${c.string}`} fill="none">
                <circle cx={at(c).x} cy={at(c).y} r={R + 3} stroke="var(--color-bg)" strokeWidth={6} />
                <circle cx={at(c).x} cy={at(c).y} r={R + 3} stroke="var(--color-ink)" strokeWidth={4} />
              </g>
            ))}
          {show &&
            lines.map((l) => {
              // On a plate in the gap between strings, clear of the strings and (where it can be) the markers.
              const box = { w: 3 + 4.5 * l.label.length, h: 8 }
              const p = labelSpot(at(l.from), at(l.to), box, markers, R)
              return (
                <g key={`t${l.from.string}:${l.from.fret}>${l.to.fret}`}>
                  <rect
                    x={p.x - box.w}
                    y={p.y - box.h}
                    width={2 * box.w}
                    height={2 * box.h}
                    rx={2}
                    fill="var(--color-bg)"
                  />
                  <text
                    x={p.x}
                    y={p.y}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fontSize={13}
                    fontWeight={800}
                    fill="var(--color-ink)"
                  >
                    {l.label}
                  </text>
                </g>
              )
            })}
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
              rx={2}
              fill="none"
              stroke="var(--color-ink)"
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
