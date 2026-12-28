import { useEffect, useRef, useState } from 'react'
import type { Lick, LickNote } from '../../theory/licks'
import { music } from '../../ui/music'
import { keySignature, links, pieces, writtenKey, writtenNotes } from './notation'
import { isMinor } from './plan'

type VexFlow = typeof import('vexflow/bravura')
type StaveNote = InstanceType<VexFlow['StaveNote']>
const RULE = 'var(--color-rule)'
/** Pixels: a line's clef, key and time signatures, and the least and most a bar takes. */
const HEAD = 110
const BAR = [250, 330] as const
/** A page to read has two bars a line on a phone and four where they get this much; never less than the second. */
const PAGE_BAR = [160, 110] as const
const COUNT = ['', 'e', '&', 'a']

/** Where a bar was drawn, from the top left of the notation. */
interface Box {
  left: number
  top: number
  width: number
  height: number
}

/**
 * Draws the lick on a treble staff (written an octave up, the clef's 8 says so) into `el`, as many bars a line as
 * `width` holds. Returns where each bar is.
 */
function draw(
  VF: VexFlow,
  el: HTMLDivElement,
  { notes, lick, tonic, page }: Omit<NotationProps, 'current'>,
  width: number,
): Box[] {
  const { Accidental, Beam, Curve, Dot, Formatter, Fraction, GraceNote, GraceNoteGroup, Renderer, Stave } = VF
  const { StaveNote, StaveTie, Stem, TabStave, Vibrato, Voice } = VF
  const perBeat = lick.perBeat ?? 4
  const key = keySignature(tonic, isMinor(lick))
  const bars = pieces(writtenNotes(notes, tonic, lick.scale), perBeat, !!page)
  /** The clef and signatures that open a line; the time signature only the first. */
  const sign = (stave: InstanceType<VexFlow['Stave']>, first: boolean) => {
    if (page === 'rhythm') stave.addClef('percussion')
    else stave.addClef('treble', 'default', '8vb').addKeySignature(key)
    if (first) stave.addTimeSignature(perBeat === 3 ? '12/8' : '4/4')
    return stave
  }
  // A page's lines are all as wide as the room, whatever their heads take.
  const heads = page
    ? [true, false].map((first) => sign(new Stave(0, 0, width), first).getNoteStartX())
    : [HEAD, HEAD]
  const head = (line: number) => heads[line ? 1 : 0]!
  const perLine = Math.min(
    bars.length,
    page ? ((width - HEAD) / 4 >= PAGE_BAR[0] ? 4 : 2) : Math.max(1, Math.floor((width - HEAD) / BAR[0])),
  )
  const barWidth = (line: number) => {
    const w = (width - head(line) - 2) / perLine
    return page ? Math.max(PAGE_BAR[1], w) : Math.min(BAR[1], Math.max(BAR[0], w))
  }
  const lineOf = (bar: number) => Math.floor(bar / perLine)
  const flat = bars.flatMap((bar, i) =>
    bar.map((p) => {
      const note = new StaveNote({
        keys: p.notes.length
          ? p.notes.map((m) => writtenKey(m) + (m.tech.includes('mute') ? '/x' : ''))
          : ['b/4'],
        duration: p.dur,
        dots: p.dots,
        type: p.notes.length ? 'n' : 'r',
        // A rhythm's stems all go up, off the count.
        ...(page === 'rhythm' ? { stemDirection: Stem.UP } : page && { autoStem: true }),
      })
      note.setStemStyle({ strokeStyle: 'currentColor' })
      if (p.dots) Dot.buildAndAttach([note], { all: true })
      if (!p.tied)
        p.notes.forEach((m, k) => {
          if (!m.grace) return
          const fretted = new GraceNote({ keys: [writtenKey(m.grace)], duration: '8', slash: true })
          fretted.setStemStyle({ strokeStyle: 'currentColor' })
          note.addModifier(new GraceNoteGroup([fretted], true), k)
        })
      return { ...p, bar: i, line: lineOf(i), note }
    }),
  )
  // Each line starts low enough for its highest note, with room for a slur or a vibrato over it. On a page the lines
  // sit closer, with room for their lowest note too, then (from `under`) the count or the tab.
  const tops: number[] = []
  const under: number[] = []
  const ends: number[] = []
  let height = 0
  for (let l = 0; l <= lineOf(bars.length - 1); l++) {
    const mine = flat.filter((p) => p.line === l).map((p) => p.note)
    const highest = Math.max(...mine.map((n) => n.getLineNumber(true)))
    // The staff is 40 px under its top, 40 px tall, its bottom line number 1.
    tops.push(height + (page ? Math.max(-10, highest * 10 - 74) : Math.max(20, highest * 10 - 65)))
    const lowest = Math.min(...mine.map((n) => n.getLineNumber()))
    // The clef's 8 hangs 20 px under the staff.
    under.push(tops[l]! + Math.max(page === 'rhythm' ? 88 : 108, 104 - lowest * 10))
    ends.push(page ? under[l]! + { melody: 0, rhythm: 22, tab: 80 }[page] : tops[l]! + 130)
    height = ends[l]! + (page ? 6 : 0)
  }
  el.replaceChildren()
  const renderer = new Renderer(el, Renderer.Backends.SVG)
  renderer.resize(Math.max(...tops.map((_, l) => head(l) + perLine * barWidth(l))) + 2, height)
  const ctx = renderer.getContext()
  // Ink, not black: the plate theme draws white engraving.
  ctx.setFillStyle('currentColor')
  ctx.setStrokeStyle('currentColor')
  const middle = (n: StaveNote) => (n.getNoteHeadBeginX() + n.getNoteHeadEndX()) / 2
  /** Bold text in our own face, centred on `x`, on a patch of the page so no line runs through it. */
  const label = (text: string, x: number, y: number, size: number, color = 'currentColor') => {
    ctx.setFont('Atkinson Hyperlegible Next, sans-serif', size, 700)
    const w = ctx.measureText(text).width
    ctx.setFillStyle('var(--color-bg)').fillRect(x - w / 2 - 1.5, y - size + 2, w + 3, size)
    ctx.setFillStyle(color).fillText(text, x - w / 2, y)
    ctx.setFillStyle('currentColor')
  }
  const boxes = bars.map((_, i): Box => {
    const at = i % perLine
    const l = lineOf(i)
    const [x, w] = [1 + (at && head(l) + at * barWidth(l)), barWidth(l) + (at ? 0 : head(l))]
    const stave = new Stave(x, tops[l]!, w)
    if (!at) sign(stave, !i)
    // The staff's lines (ledger lines too) are the tab's hairlines: 1 px of the rule grey. The rest is ink.
    stave.setDefaultLedgerLineStyle({ strokeStyle: RULE, lineWidth: 1 })
    ctx.setStrokeStyle(RULE)
    stave.setContext(ctx).draw()
    ctx.setStrokeStyle('currentColor')
    const staveNotes = flat.filter((p) => p.bar === i).map((p) => p.note)
    const voice = new Voice({ numBeats: perBeat === 3 ? 12 : 4, beatValue: perBeat === 3 ? 8 : 4 })
    voice.addTickables(staveNotes)
    Accidental.applyAccidentals([voice], key)
    const beams = Beam.generateBeams(staveNotes, {
      groups: [new Fraction(perBeat === 3 ? 3 : 2, 8)],
      ...(page === 'rhythm' && { stemDirection: Stem.UP }),
    })
    new Formatter().joinVoices([voice]).format([voice], stave.getNoteEndX() - stave.getNoteStartX() - 8)
    voice.draw(ctx, stave)
    beams.forEach((b) => b.setContext(ctx).draw())
    if (page === 'tab') {
      const tab = new TabStave(x, under[l]!, w, { spaceAboveStaffLn: 0, spacingBetweenLinesPx: 12 })
      if (!at) tab.addTabGlyph()
      ctx.setStrokeStyle(RULE)
      tab.setContext(ctx).draw()
      ctx.setStrokeStyle('currentColor')
      for (const p of flat)
        if (p.bar === i && !p.tied)
          for (const n of p.notes)
            label(String(n.fret), middle(p.note), tab.getYForLine(n.string - 1) + 5, 14)
    }
    if (page === 'rhythm')
      for (const p of flat)
        if (p.bar === i && !p.tied) {
          const step = p.at % (4 * perBeat)
          const text = COUNT[step % perBeat] || String(step / perBeat + 1)
          // A rest is counted too, quietly.
          label(text, middle(p.note), under[l]! + 12, 14, p.notes.length ? undefined : 'var(--color-muted)')
        }
    const left = at ? x : stave.getNoteStartX() + 1
    const top = Math.max(0, l ? ends[l - 1]! + 2 : 0)
    return { left, top, width: x + w - left, height: ends[l]! - top }
  })
  /** `join` for two notes on one line; over a line break, once out of the one line and once into the next. */
  const over = (
    from: (typeof flat)[number],
    to: (typeof flat)[number],
    join: (a: StaveNote | undefined, b: StaveNote | undefined) => void,
  ) => {
    if (from.line === to.line) return join(from.note, to.note)
    join(from.note, undefined)
    join(undefined, to.note)
  }
  flat.forEach((p, i) => {
    if (!p.tied) return
    const idx = p.notes.map((_, k) => k)
    over(flat[i - 1]!, p, (firstNote, lastNote) =>
      new StaveTie({ firstNote, lastNote, firstIndexes: idx, lastIndexes: idx }).setContext(ctx).draw(),
    )
  })
  for (const { kind, heads, ...l } of links(flat)) {
    const [from, to] = [flat[l.from]!, flat[l.to]!]
    // A slide's line can't cross a line break; a slur can.
    if (kind === 'slur' || from.line !== to.line) {
      over(from, to, (a, b) => new Curve(a, b, {}).setContext(ctx).draw())
      continue
    }
    // Our own line: VexFlow's levels off between heads this close. It leans even when both heads share a line.
    const lean = from.notes[heads[0]]!.midi < to.notes[heads[1]]!.midi ? 2 : -2
    ctx.setLineWidth(1.5)
    ctx.beginPath()
    ctx.moveTo(from.note.getTieRightX() + 1, from.note.getYs()[heads[0]]! + lean)
    ctx.lineTo(to.note.getTieLeftX() - 1, to.note.getYs()[heads[1]]! - lean)
    ctx.stroke()
  }
  for (const { note, notes, tied } of flat) {
    if (tied || !notes.some((m) => m.tech.includes('vibrato'))) continue
    // Drawn over the finished note, not added to it: as a modifier it pushes the note's tie and slurs aside.
    const { topY, baseY } = note.getStemExtents()
    const y = Math.min(topY, baseY, note.checkStave().getYForLine(0)) - 14
    new Vibrato().setVibratoWidth(28).setContext(ctx).renderText(ctx, note.getAbsoluteX(), y)
  }
  return boxes
}

interface NotationProps {
  notes: readonly LickNote[]
  lick: Pick<Lick, 'perBeat' | 'scale'>
  /** The key the notes are in. */
  tonic: string
  /**
   * A line to read rather than a lick: real rests, stems by the book, two bars or more on every line. `rhythm` has
   * the count under a one-pitch staff, `tab` the frets under each line.
   */
  page?: 'melody' | 'rhythm' | 'tab'
  /** The bar being played, boxed. */
  current?: number | null
}

/**
 * The lick in standard notation, spelled from its own note names (never re-spelled). VexFlow loads only when this
 * shows, in its own chunk.
 */
export function Notation({ notes, lick, tonic, page, current = null }: NotationProps) {
  const ref = useRef<HTMLDivElement>(null)
  const [boxes, setBoxes] = useState<Box[]>([])
  const [failed, setFailed] = useState(false)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const box = ref.current
    if (!box) return
    const seen = new ResizeObserver(() => setWidth(box.clientWidth))
    seen.observe(box)
    return () => seen.disconnect()
  }, [])
  useEffect(() => {
    if (!width) return
    let live = true
    import('vexflow/bravura')
      .then(async (VF) => {
        // The import starts loading the music font; drawn before it is in, every note sits in the wrong place.
        await document.fonts.ready
        if (live && ref.current) setBoxes(draw(VF, ref.current, { notes, lick, tonic, page }, width))
      })
      .catch((e) => {
        console.warn('Could not draw the notation', e)
        if (live) setFailed(true)
      })
    return () => void (live = false)
  }, [notes, lick, tonic, page, width])
  if (failed)
    return (
      <p className="text-base">
        ✗ The notation couldn’t load
        {page ? ': go online once and open it again.' : '; the tab above has every note.'}
      </p>
    )
  const here = current === null ? undefined : boxes[current]
  return (
    <div
      role="img"
      aria-label={
        page === 'rhythm'
          ? 'Rhythm notation'
          : `Standard notation, key of ${music(tonic)}${isMinor(lick) ? ' minor' : ''}`
      }
      // Contained, so a wide staff scrolls in here and never widens the page.
      className="relative min-h-[150px] overflow-x-auto text-ink contain-inline-size"
    >
      <div ref={ref} />
      {here && (
        <div
          data-here
          className="pointer-events-none absolute rounded-sm border-[2.5px] border-ink"
          style={here}
        />
      )}
    </div>
  )
}
