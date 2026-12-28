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

/**
 * Draws the lick on a treble staff (written an octave up, the clef's 8 says so) into `el`, as many bars a line as
 * `width` holds.
 */
function draw(VF: VexFlow, el: HTMLDivElement, { notes, lick, tonic }: NotationProps, width: number) {
  const { Accidental, Beam, Curve, Dot, Formatter, Fraction, GraceNote, GraceNoteGroup, Renderer, Stave } = VF
  const { StaveNote, StaveTie, Vibrato, Voice } = VF
  const perBeat = lick.perBeat ?? 4
  const key = keySignature(tonic, isMinor(lick))
  const bars = pieces(writtenNotes(notes, tonic, lick.scale), perBeat)
  const perLine = Math.min(bars.length, Math.max(1, Math.floor((width - HEAD) / BAR[0])))
  const barW = Math.min(BAR[1], Math.max(BAR[0], (width - HEAD - 2) / perLine))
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
  // Each line starts low enough for its highest note, with room for a slur or a vibrato over it.
  const tops: number[] = []
  let height = 0
  for (let l = 0; l <= lineOf(bars.length - 1); l++) {
    const highest = Math.max(...flat.filter((p) => p.line === l).map((p) => p.note.getLineNumber(true)))
    tops.push(height + Math.max(20, highest * 10 - 65))
    height = tops[l]! + 130
  }
  el.replaceChildren()
  const renderer = new Renderer(el, Renderer.Backends.SVG)
  renderer.resize(HEAD + perLine * barW + 2, height)
  const ctx = renderer.getContext()
  // Ink, not black: the plate theme draws white engraving.
  ctx.setFillStyle('currentColor')
  ctx.setStrokeStyle('currentColor')
  bars.forEach((_, i) => {
    const at = i % perLine
    const stave = new Stave(1 + (at && HEAD + at * barW), tops[lineOf(i)]!, barW + (at ? 0 : HEAD))
    if (!at) stave.addClef('treble', 'default', '8vb').addKeySignature(key)
    if (!i) stave.addTimeSignature(perBeat === 3 ? '12/8' : '4/4')
    // The staff's lines (ledger lines too) are the tab's hairlines: 1 px of the rule grey. The rest is ink.
    stave.setDefaultLedgerLineStyle({ strokeStyle: RULE, lineWidth: 1 })
    ctx.setStrokeStyle(RULE)
    stave.setContext(ctx).draw()
    ctx.setStrokeStyle('currentColor')
    const staveNotes = flat.filter((p) => p.bar === i).map((p) => p.note)
    const voice = new Voice({ numBeats: perBeat === 3 ? 12 : 4, beatValue: perBeat === 3 ? 8 : 4 })
    voice.addTickables(staveNotes)
    Accidental.applyAccidentals([voice], key)
    const beams = Beam.generateBeams(staveNotes, { groups: [new Fraction(perBeat === 3 ? 3 : 2, 8)] })
    new Formatter().joinVoices([voice]).format([voice], stave.getNoteEndX() - stave.getNoteStartX() - 8)
    voice.draw(ctx, stave)
    beams.forEach((b) => b.setContext(ctx).draw())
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
}

interface NotationProps {
  notes: readonly LickNote[]
  lick: Pick<Lick, 'perBeat' | 'scale'>
  /** The key the notes are in. */
  tonic: string
}

/**
 * The lick in standard notation, spelled from its own note names (never re-spelled). VexFlow loads only when this
 * shows, in its own chunk.
 */
export function Notation({ notes, lick, tonic }: NotationProps) {
  const ref = useRef<HTMLDivElement>(null)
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
        if (live && ref.current) draw(VF, ref.current, { notes, lick, tonic }, width)
      })
      .catch((e) => {
        console.warn('Could not draw the notation', e)
        if (live) setFailed(true)
      })
    return () => void (live = false)
  }, [notes, lick, tonic, width])
  if (failed) return <p className="text-base">✗ The notation couldn’t load; the tab above has every note.</p>
  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Standard notation, key of ${music(tonic)}${isMinor(lick) ? ' minor' : ''}`}
      // Contained, so a wide staff scrolls in here and never widens the page.
      className="min-h-[150px] overflow-x-auto text-ink contain-inline-size"
    />
  )
}
