import { useEffect, useRef, useState } from 'react'
import type { LickNote } from '../../theory/licks'
import { usePhone } from '../../ui/usePhone'
import { pieces, writtenKey } from './notation'

type VexFlow = typeof import('vexflow/bravura')
const RULE = 'var(--color-rule)'

/** Draws the lick on a treble staff (written an octave up, the clef's 8 says so) into `el`. */
function draw(
  VF: VexFlow,
  el: HTMLDivElement,
  notes: readonly LickNote[],
  perBeat: number,
  key: string,
  barW: number,
) {
  const { Accidental, Beam, Dot, Formatter, Fraction, Renderer, Stave, StaveNote, StaveTie, Voice } = VF
  const bars = pieces(notes, perBeat)
  const head = 110 // the first bar also holds the clef, key and time signatures
  el.replaceChildren()
  const renderer = new Renderer(el, Renderer.Backends.SVG)
  renderer.resize(head + bars.length * barW + 2, 150)
  const ctx = renderer.getContext()
  // Ink, not black: the plate theme draws white engraving.
  ctx.setFillStyle('currentColor')
  ctx.setStrokeStyle('currentColor')
  let x = 1
  const written = bars.map((bar, i) => {
    const stave = new Stave(x, 20, barW + (i ? 0 : head))
    if (!i)
      stave
        .addClef('treble', 'default', '8vb')
        .addKeySignature(key)
        .addTimeSignature(perBeat === 3 ? '12/8' : '4/4')
    // The staff's lines (ledger lines too) are the tab's hairlines: 1 px of the rule grey. The rest is ink.
    stave.setDefaultLedgerLineStyle({ strokeStyle: RULE, lineWidth: 1 })
    ctx.setStrokeStyle(RULE)
    stave.setContext(ctx).draw()
    ctx.setStrokeStyle('currentColor')
    x += stave.getWidth()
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
  const flat = bars.flat()
  const all = written.flat()
  flat.forEach((p, i) => {
    if (!p.tied) return
    const idx = p.notes.map((_, k) => k)
    new StaveTie({ firstNote: all[i - 1], lastNote: all[i], firstIndexes: idx, lastIndexes: idx })
      .setContext(ctx)
      .draw()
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
  const barW = usePhone() ? 250 : 330
  useEffect(() => {
    let live = true
    import('vexflow/bravura')
      .then(async (VF) => {
        // The import starts loading the music font; drawn before it is in, every note sits in the wrong place.
        await document.fonts.ready
        if (live && ref.current) draw(VF, ref.current, notes, perBeat, keySig, barW)
      })
      .catch((e) => {
        console.warn('Could not draw the notation', e)
        if (live) setFailed(true)
      })
    return () => void (live = false)
  }, [notes, perBeat, keySig, barW])
  if (failed) return <p className="text-base">✗ The notation couldn’t load; the tab above has every note.</p>
  return (
    <div
      ref={ref}
      role="img"
      aria-label={`Standard notation, key of ${keySig.replace('m', ' minor')}`}
      className="min-h-[150px] overflow-x-auto text-ink"
    />
  )
}
