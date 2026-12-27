import { useEffect, useRef, useState } from 'react'
import type { LickNote } from '../../theory/licks'
import { pieces, writtenKey } from './notation'

type VexFlow = typeof import('vexflow/bravura')
type StaveNote = InstanceType<VexFlow['StaveNote']>
const RULE = 'var(--color-rule)'
/** Pixels: a line's clef, key and time signatures, the least and most a bar takes, and a line's height. */
const HEAD = 110
const BAR = [250, 330] as const
const LINE = 150

/**
 * Draws the lick on a treble staff (written an octave up, the clef's 8 says so) into `el`, as many bars a line as
 * `width` holds.
 */
function draw(
  VF: VexFlow,
  el: HTMLDivElement,
  notes: readonly LickNote[],
  perBeat: number,
  key: string,
  width: number,
) {
  const { Accidental, Beam, Dot, Formatter, Fraction, Renderer, Stave, StaveNote, StaveTie, Voice } = VF
  const bars = pieces(notes, perBeat)
  const perLine = Math.min(bars.length, Math.max(1, Math.floor((width - HEAD) / BAR[0])))
  const barW = Math.min(BAR[1], Math.max(BAR[0], (width - HEAD - 2) / perLine))
  const lineOf = (bar: number) => Math.floor(bar / perLine)
  el.replaceChildren()
  const renderer = new Renderer(el, Renderer.Backends.SVG)
  renderer.resize(HEAD + perLine * barW + 2, LINE * (lineOf(bars.length - 1) + 1))
  const ctx = renderer.getContext()
  // Ink, not black: the plate theme draws white engraving.
  ctx.setFillStyle('currentColor')
  ctx.setStrokeStyle('currentColor')
  const written = bars.map((bar, i) => {
    const at = i % perLine
    const stave = new Stave(1 + (at && HEAD + at * barW), 20 + LINE * lineOf(i), barW + (at ? 0 : HEAD))
    if (!at) stave.addClef('treble', 'default', '8vb').addKeySignature(key)
    if (!i) stave.addTimeSignature(perBeat === 3 ? '12/8' : '4/4')
    // The staff's lines (ledger lines too) are the tab's hairlines: 1 px of the rule grey. The rest is ink.
    stave.setDefaultLedgerLineStyle({ strokeStyle: RULE, lineWidth: 1 })
    ctx.setStrokeStyle(RULE)
    stave.setContext(ctx).draw()
    ctx.setStrokeStyle('currentColor')
    const staveNotes = bar.map((p) => {
      const n = new StaveNote({
        keys: p.notes.length
          ? p.notes.map((m) => writtenKey(m) + (m.tech.includes('mute') ? '/x' : ''))
          : ['b/4'],
        duration: p.dur,
        dots: p.dots,
        type: p.notes.length ? 'n' : 'r',
      })
      if (p.dots) Dot.buildAndAttach([n], { all: true })
      return n
    })
    const voice = new Voice({ numBeats: perBeat === 3 ? 12 : 4, beatValue: perBeat === 3 ? 8 : 4 })
    voice.addTickables(staveNotes)
    Accidental.applyAccidentals([voice], key)
    const beams = Beam.generateBeams(staveNotes, { groups: [new Fraction(perBeat === 3 ? 3 : 2, 8)] })
    new Formatter().joinVoices([voice]).format([voice], stave.getNoteEndX() - stave.getNoteStartX() - 8)
    voice.draw(ctx, stave)
    beams.forEach((b) => b.setContext(ctx).draw())
    return staveNotes
  })
  const flat = bars.flatMap((bar, i) => bar.map((p, k) => ({ ...p, line: lineOf(i), note: written[i]![k]! })))
  flat.forEach((p, i) => {
    if (!p.tied) return
    const idx = p.notes.map((_, k) => k)
    const from = flat[i - 1]!
    const tie = (firstNote: StaveNote | null, lastNote: StaveNote | null) =>
      new StaveTie({ firstNote, lastNote, firstIndexes: idx, lastIndexes: idx }).setContext(ctx).draw()
    if (from.line === p.line) return tie(from.note, p.note)
    // Over a line break: out of the one line and into the next.
    tie(from.note, null)
    tie(null, p.note)
  })
}

/**
 * The lick in standard notation, spelled from its own note names (never re-spelled). VexFlow loads only when this
 * shows, in its own chunk.
 */
export function Notation({
  notes,
  perBeat,
  keySig,
}: {
  notes: readonly LickNote[]
  perBeat: number
  keySig: string
}) {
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
        if (live && ref.current) draw(VF, ref.current, notes, perBeat, keySig, width)
      })
      .catch((e) => {
        console.warn('Could not draw the notation', e)
        if (live) setFailed(true)
      })
    return () => void (live = false)
  }, [notes, perBeat, keySig, width])
  if (failed) return <p className="text-base">✗ The notation couldn’t load; the tab above has every note.</p>
  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Standard notation, key of ${keySig.replace('m', ' minor')}`}
      // Contained, so a wide staff scrolls in here and never widens the page.
      className="min-h-[150px] overflow-x-auto text-ink contain-inline-size"
    />
  )
}
