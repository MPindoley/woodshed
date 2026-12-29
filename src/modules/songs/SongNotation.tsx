import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { engrave, type Part, type VexFlow } from './engrave'
import { SheetView, type SheetLine } from './SheetView'
import { beams, layOut, onsets, voicesOf, type BarNeed, type LaidBar } from './sheet'
import type { SheetProps } from './SongTab'
import { clefOf, headsOf, signatureFor, writeBends } from './staff'

/** Room for a clef, each sharp or flat after it, a meter, a repeat's sign. */
const CLEF = 42
const SIGN = 10
const meterRoom = (time: readonly number[]) => (Math.max(...time) > 9 ? 42 : 28)
const REPEAT = 24
/** Half a head, and what an accidental, a grace note, a dot or a flag adds beside it. */
const HEAD = 6
const BESIDE = { accidental: 11, grace: 22, dot: 7, flag: 8, second: 10 }

function needs(part: Part, [from, to]: readonly [number, number]): BarNeed[] {
  return part.song.bars.slice(from, to).map((b, i) => {
    const bar = from + i
    const beats = part.bars[bar]!
    const beamed = new Set(
      voicesOf(beats).flatMap((v) => beams(v, b.time).flatMap((run) => run.map((k) => v[k]!))),
    )
    return {
      bar,
      lead: 10 + (b.open ? REPEAT : 0) + (part.meter(bar) ? meterRoom(b.time) : 0),
      trail: 4 + (b.close ? REPEAT : 0),
      starts: i > 0 && !!b.section,
      cols: onsets(beats, b.time).map(({ at, dur, beats }) => {
        const heads = beats.flatMap((x) => part.heads[bar]!.get(x) ?? [])
        const signs = Math.min(3, heads.filter((h) => h.sign).length)
        const left =
          HEAD + 2 + signs * BESIDE.accidental + (heads.some((h) => h.note.grace) ? BESIDE.grace : 0)
        const right =
          HEAD +
          2 +
          Math.max(0, ...beats.map((x) => x.dots)) * BESIDE.dot +
          (beats.some((x) => x.value > 4 && x.notes.length && !beamed.has(x)) ? BESIDE.flag : 0) +
          (heads.some((h) => heads.some((o) => o.line - h.line === 0.5)) ? BESIDE.second : 0)
        return { at, dur, left, need: left + right }
      }),
    }
  })
}

/** How far down a line's staff starts, and its picture's height: room for its notes, their stems and their marks. */
function heights(part: Part, bars: LaidBar[]) {
  let high = 5
  let low = 1
  for (const { bar } of bars) {
    const voices = voicesOf(part.bars[bar]!)
    voices.forEach((voice, v) => {
      const runs = beams(voice, part.song.bars[bar]!.time)
      const one = voices.length < 2 && part.clef.sign !== 'percussion'
      voice.forEach((b, i) => {
        const lines = (runs.find((run) => run.includes(i)) ?? [i]).flatMap((k) =>
          part.heads[bar]!.get(voice[k]!)!.map((h) => h.line),
        )
        if (!lines.length) return
        // A stem is 3½ spaces; a beam that leans and a tuplet's number go further.
        const stem = b.value === 1 ? 0 : 3.5 + (b.value > 4 ? 1 : 0) + (b.tuplet ? 3 : 0)
        const top = Math.max(...lines)
        const bottom = Math.min(...lines)
        const up = one ? top + bottom <= 6 : !v
        const marks = b.notes.some((n) => n.tech.length || n.tied) ? 1.5 : 0
        high = Math.max(high, top + (up ? stem : 1) + marks)
        low = Math.min(low, bottom - (up ? 1 : stem))
      })
    })
  }
  const top = Math.max(26, (high - 5) * 10 + 6)
  // The 8 under a clef hangs 20 px under the staff.
  return { top, height: top + 40 + Math.max(part.clef.up ? 30 : 14, (1 - low) * 10 + 6) }
}

const Staff = memo(function Staff({ VF, part, line }: { VF: VexFlow | null; part: Part; line: SheetLine }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const { top, height } = heights(part, line.bars)
    if (VF) engrave(VF, ref.current!, part, line.bars, top, height)
  }, [VF, part, line])
  return <div ref={ref} />
})

/** The same track in standard notation (VexFlow, loaded when it is first shown). */
export function SongNotation(props: SheetProps) {
  const { song, track: place, range } = props
  const track = song.tracks[place]
  const [from, to] = range
  const [VF, setVF] = useState<VexFlow | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    import('vexflow/bravura')
      .then(async (loaded) => {
        // The import starts loading the music font; drawn before it is in, every note sits in the wrong place.
        await document.fonts.ready
        if (live) setVF(loaded)
      })
      .catch((e) => {
        console.warn('Could not load the notation', e)
        if (live) setFailed(true)
      })
    return () => void (live = false)
  }, [])
  const part = useMemo((): Part => {
    const clef = track ? clefOf(track) : { sign: 'treble' as const, up: 0 }
    const { name, signs } = signatureFor(song.key)
    const bars = song.bars.map((_, i) => writeBends(track?.bars[i] ?? [], song.key))
    return {
      song,
      clef,
      keyName: name,
      bars,
      heads: bars.map((b) => headsOf(b, clef, signs)),
      meter: (bar) => bar === from || String(song.bars[bar]!.time) !== String(song.bars[bar - 1]!.time),
    }
  }, [song, track, from])
  const lay = useCallback(
    (room: number): SheetLine[] => {
      const signs = part.clef.sign === 'percussion' ? 0 : signatureFor(song.key).signs.length
      return layOut(needs(part, [from, to]), room - 1, CLEF + signs * SIGN).map((bars) => ({
        bars,
        body: heights(part, bars).height,
      }))
    },
    [part, song, from, to],
  )
  const draw = useCallback((line: SheetLine) => <Staff VF={VF} part={part} line={line} />, [VF, part])
  if (failed)
    return <p className="text-base">✗ The notation couldn’t load: go online once and open it again.</p>
  return <SheetView {...props} kind="Notation" lay={lay} draw={draw} />
}
