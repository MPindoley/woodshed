// Draws one line of a song in standard notation with VexFlow, on the places `layOut` found (no VexFlow formatting: the
// chords over the staff and the box that moves over it need the same places).
import { isSlide, isSlur } from '../../theory/licks'
import type { Song } from '../../theory/song'
import { beams, nextOnString, tuplets, voicesOf, type LaidBar } from './sheet'
import { placeOn, type Clef, type Head, type WrittenBeat } from './staff'

export type VexFlow = typeof import('vexflow/bravura')
type StaveNote = InstanceType<VexFlow['StaveNote']>

/** A track ready to draw: its written bars, their heads, and where a meter is shown. */
export interface Part {
  song: Song
  clef: Clef
  /** The key as VexFlow names it. */
  keyName: string
  bars: WrittenBeat[][]
  heads: Map<WrittenBeat, Head[]>[]
  meter: (bar: number) => boolean
}

const RULE = 'var(--color-rule)'
const VALUE = { 1: 'w', 2: 'h', 4: 'q', 8: '8', 16: '16', 32: '32', 64: '64' } as const

/** Draws the bars into `el`, the staff's top line `top` down in a picture `height` tall. */
export function engrave(
  VF: VexFlow,
  el: HTMLDivElement,
  part: Part,
  laid: LaidBar[],
  top: number,
  height: number,
) {
  const { Accidental, Barline, Beam, Curve, Dot, GraceNote, GraceNoteGroup, ModifierContext, Renderer } = VF
  const { Stave, StaveNote, StaveTie, Stem, TickContext, Tuplet, Vibrato } = VF
  const { song, clef, bars } = part
  const last = laid.at(-1)!
  el.replaceChildren()
  const renderer = new Renderer(el, Renderer.Backends.SVG)
  renderer.resize(last.x + last.w + 1, height)
  const ctx = renderer.getContext()
  // Ink, not black: the plate theme draws white engraving.
  ctx.setFillStyle('currentColor')
  ctx.setStrokeStyle('currentColor')
  /** Every beat drawn on this line, with its note. */
  const drawn = new Map<WrittenBeat, StaveNote>()

  laid.forEach((b, i) => {
    const bar = song.bars[b.bar]!
    const beats = bars[b.bar]!
    const stave = new Stave(b.x, top, b.w, { spaceAboveStaffLn: 0 })
    if (!i) {
      if (clef.sign === 'percussion') stave.addClef('percussion')
      else stave.addClef(clef.sign, 'default', clef.up ? '8vb' : undefined).addKeySignature(part.keyName)
    }
    if (part.meter(b.bar)) stave.addTimeSignature(bar.time.join('/'))
    if (bar.open) stave.setBegBarType(Barline.type.REPEAT_BEGIN)
    else if (i) stave.setBegBarType(Barline.type.NONE)
    if (bar.close) stave.setEndBarType(Barline.type.REPEAT_END)
    else if (b.bar === song.bars.length - 1) stave.setEndBarType(Barline.type.END)
    // The staff's lines (ledger lines too) are the tab's hairlines: 1 px of the rule grey. The rest is ink.
    stave.setDefaultLedgerLineStyle({ strokeStyle: RULE, lineWidth: 1 })
    ctx.setStrokeStyle(RULE)
    stave.setContext(ctx).draw()
    ctx.setStrokeStyle('currentColor')

    const voices = voicesOf(beats)
    const middle = (b.cols[0]!.x + b.x + b.w) / 2
    if (!beats.length) voices.push([{ at: 0, dur: 1, value: 1, dots: 0, voice: 0, notes: [] }])
    voices.forEach((voice, v) => {
      const up = clef.sign === 'percussion' && voices.length < 2 ? true : voices.length > 1 ? !v : null
      for (const beat of voice) {
        const heads = part.heads[b.bar]!.get(beat) ?? []
        const rest = !heads.length
        const note = new StaveNote({
          clef: clef.sign,
          keys: rest ? ['b/4'] : heads.map((h) => h.key),
          duration: VALUE[beat.value],
          dots: beat.dots,
          type: rest ? 'r' : 'n',
          ...(rest && { restLine: (voices.length > 1 ? (v ? 1 : 5) : 3) + (beat.value === 1 ? 1 : 0) }),
          ...(up === null ? { autoStem: true } : { stemDirection: up ? Stem.UP : Stem.DOWN }),
        })
        note.setStemStyle({ strokeStyle: 'currentColor' })
        heads.forEach((h, k) => {
          if (h.sign) note.addModifier(new Accidental(h.sign), k)
          if (!h.note.grace || h.note.tied) return
          const fretted = new GraceNote({
            keys: [placeOn(clef, h.note.grace).key],
            duration: '8',
            slash: true,
          })
          fretted.setStemStyle({ strokeStyle: 'currentColor' })
          note.addModifier(new GraceNoteGroup([fretted], true), k)
        })
        if (beat.dots) Dot.buildAndAttach([note], { all: true })
        if (beat.dots === 2) Dot.buildAndAttach([note], { all: true })
        drawn.set(beat, note)
      }
    })
    const of = (voice: WrittenBeat[]) => voice.map((x) => drawn.get(x)!)
    const joined = voices.map((voice) => {
      const notes = of(voice)
      const runs = beams(voice, bar.time)
      return {
        // Made before the notes are drawn: a beamed note has no flag of its own.
        beams: runs.map(
          (run) =>
            new Beam(
              run.map((k) => notes[k]!),
              voices.length < 2 && clef.sign !== 'percussion',
            ),
        ),
        tuplets: tuplets(voice).map(
          ({ from, to, ratio }) =>
            new Tuplet(notes.slice(from, to + 1), {
              numNotes: ratio[0],
              notesOccupied: ratio[1],
              bracketed: !runs.some((r) => r.includes(from) && r.includes(to)),
              location:
                notes[from]!.getStemDirection() === Stem.DOWN ? Tuplet.LOCATION_BOTTOM : Tuplet.LOCATION_TOP,
            }),
        ),
      }
    })
    const alone = voices.flat().length === 1 && !voices.flat()[0]!.notes.length
    for (const col of b.cols) {
      const here = voices.flat().filter((x) => x.at === col.at)
      const modifiers = new ModifierContext()
      const tick = new TickContext()
      for (const beat of here) {
        const note = drawn.get(beat)!
        note.setStave(stave).addToModifierContext(modifiers)
        tick.addTickable(note)
      }
      tick.preFormat().setX(0)
      const note = here[0] && drawn.get(here[0])!
      // `getAbsoluteX` is the left of the heads, 12 px wide.
      if (note) tick.setX((alone ? middle : col.x) - 6 - note.getAbsoluteX())
      for (const beat of here) drawn.get(beat)!.setContext(ctx).draw()
    }
    for (const { beams, tuplets } of joined) for (const x of [...beams, ...tuplets]) x.setContext(ctx).draw()
  })

  const first = laid[0]!.bar
  /** A beat's note on this line, and the place of one of its heads. */
  const spot = (bar: number, beat: WrittenBeat | undefined, midi: number) => {
    const note = beat && drawn.get(beat)
    const head = note ? part.heads[bar]!.get(beat)!.findIndex((h) => h.note.midi === midi) : -1
    return note && head >= 0 ? { note, head } : undefined
  }
  for (let bar = Math.max(0, first - 1); bar <= Math.min(last.bar + 1, bars.length - 1); bar++)
    for (const beat of bars[bar]!)
      for (const n of beat.notes) {
        const to = spot(bar, beat, n.midi)
        if (n.tied) {
          // From the beat before it in its voice; over a line break, out of one line and into the next.
          const own = bars[bar]!.filter((x) => x.voice === beat.voice && x.at < beat.at)
          const from = own.length ? bar : bar - 1
          const before = own.at(-1) ?? bars[from]?.findLast((x) => x.voice === beat.voice)
          const start = spot(from, before, n.midi)
          if (start || to)
            new StaveTie({
              firstNote: start?.note,
              lastNote: to?.note,
              firstIndexes: [start?.head ?? to!.head],
              lastIndexes: [to?.head ?? start!.head],
            })
              .setContext(ctx)
              .draw()
        }
        const slur = n.tech.find(isSlur)
        const next = slur && nextOnString(bars, bar, beat.at, n.string)
        if (next) {
          const target = spot(
            next.bar,
            bars[next.bar]!.find((x) => x.at === next.at && x.notes.includes(next.note)),
            next.note.midi,
          )
          if (isSlide(slur) && to && target) {
            // Our own line: VexFlow's levels off between heads this close. It leans even between two heads on a line.
            const lean = n.midi < next.note.midi ? 2 : -2
            ctx.setLineWidth(1.5)
            ctx.beginPath()
            ctx.moveTo(to.note.getTieRightX() + 1, to.note.getYs()[to.head]! + lean)
            ctx.lineTo(target.note.getTieLeftX() - 1, target.note.getYs()[target.head]! - lean)
            ctx.stroke()
          } else if (to || target) {
            // Flatter between notes this close: at full height it looks like a caret.
            const span = to && target ? target.note.getAbsoluteX() - to.note.getAbsoluteX() : 40
            const rise = { x: 0, y: Math.min(10, span / 4) }
            new Curve(to?.note, target?.note, { cps: [rise, rise] }).setContext(ctx).draw()
          }
        }
        if (to && !n.tied && n.tech.includes('vibrato')) {
          // Drawn over the finished note, not added to it: as a modifier it pushes the note's tie and slurs aside.
          const { topY, baseY } = to.note.getStemExtents()
          const y = Math.min(topY, baseY, top) - 14
          new Vibrato().setVibratoWidth(28).setContext(ctx).renderText(ctx, to.note.getAbsoluteX(), y)
        }
      }
}
