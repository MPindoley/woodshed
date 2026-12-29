// How a song's bars are laid out for its tab and its notation, and said in words (pure: no React, no VexFlow).
import { spelledWithOctave } from '../../audio/check'
import type { TabNote } from '../../fretboard/TabStaff'
import { noteWords } from '../../fretboard/tabWords'
import { isSlur } from '../../theory/licks'
import { realize, renumber } from '../../theory/numbers'
import {
  barTicks,
  chordPlace,
  QUARTER,
  type Song,
  type SongBar,
  type SongBeat,
  type SongChord,
  type SongNote,
  type SongTrack,
} from '../../theory/song'
import type { Key } from '../../theory/types'

/** A chord as the screen writes it. */
export interface ShownChord {
  at: number
  hit?: SongChord['hit']
  number: string
  symbol: string
}

/** Every bar's chords, numbered from `from` (the Harmony Lab's `numberedFrom`), whatever the song counts from. */
export function shownChords({ bars, key }: Song, from: Key): ShownChord[][] {
  const own = bars.map((b) => [...b.chords])
  const numbered = from.tonic === key.tonic ? own : renumber(own, key.tonic, from.tonic)
  return numbered.map((chords, i) =>
    realize(chords, from.tonic).map(({ number, symbol }, k) => {
      const { at, hit } = own[i]![k]!
      return { at, number, symbol, ...(hit && { hit }) }
    }),
  )
}

/** The chord that goes on into a bar, to write it again there: its place in the bar is its start. */
export function goesOn(
  { bars }: Pick<Song, 'bars'>,
  shown: ShownChord[][],
  bar: number,
): ShownChord | undefined {
  const [from, k] = chordPlace(bars, bar, -1) ?? []
  const chord = from === undefined ? undefined : shown[from]![k!]!
  return chord && { at: 0, number: chord.number, symbol: chord.symbol }
}

/** Where a bar's beams start afresh, in ticks: each quarter; each three 8ths of 6/8; 2 2 3 in 7/8. */
export function pulses([beats, unit]: SongBar['time']): number[] {
  const tick = (4 * QUARTER) / unit
  if (unit <= 4) return Array.from({ length: Math.ceil((beats * tick) / QUARTER) }, (_, i) => i * QUARTER)
  const step = beats % 3 ? 2 : 3
  return Array.from({ length: Math.max(1, Math.floor(beats / step)) }, (_, i) => i * step * tick)
}

/**
 * The notes that share a beam: neighbours in one pulse, two or more. A tuplet that runs over a pulse keeps its beam to
 * itself. Places in `beats`, one voice's.
 */
export function beams(beats: readonly SongBeat[], time: SongBar['time']): number[][] {
  const starts = pulses(time)
  const pulse = beats.map((b) => starts.findLastIndex((s) => s <= b.at))
  tuplets(beats).forEach(({ from, to }, k) => {
    if (pulse[from] !== pulse[to]) pulse.fill(-1 - k, from, to + 1)
  })
  const out: number[][] = []
  beats.forEach((b, i) => {
    if (b.value < 8 || !b.notes.length) return
    const run = out.at(-1)
    if (run?.at(-1) === i - 1 && pulse[i - 1] === pulse[i]) run.push(i)
    else out.push([i])
  })
  return out.filter((run) => run.length > 1)
}

const plain = (b: SongBeat) => (4 * QUARTER) / b.value

/** One voice's tuplets: from and to (its last place), and the number written over it. A cut-off one still counts. */
export function tuplets(beats: readonly SongBeat[]): { from: number; to: number; ratio: [number, number] }[] {
  const out: { from: number; to: number; ratio: [number, number] }[] = []
  let ticks = 0
  let least = Infinity
  let open = false
  beats.forEach((b, i) => {
    if (!b.tuplet) return void (open = false)
    const [n, m] = b.tuplet
    if (!open || out.at(-1)!.ratio[0] !== n) {
      out.push({ from: i, to: i, ratio: [n, m] })
      ticks = 0
      least = Infinity
    }
    out.at(-1)!.to = i
    ticks += (plain(b) * (2 - 2 ** -b.dots) * m) / n
    least = Math.min(least, plain(b))
    const times = ticks / (least * m)
    open = Math.abs(times - Math.round(times)) > 0.01
  })
  return out
}

/** A bar's beats by voice, the main one first. */
export const voicesOf = (beats: readonly SongBeat[]): SongBeat[][] =>
  [...new Set(beats.map((b) => b.voice))].sort((a, b) => a - b).map((v) => beats.filter((b) => b.voice === v))

/** What a bar needs on the page: its signs before and after the music, and the least room for each onset. */
export interface BarNeed {
  bar: number
  lead: number
  trail: number
  /** `left` is what stands before the middle of its notes (half of `need` without it). */
  cols: { at: number; dur: number; need: number; left?: number }[]
  /** A section starts here, and so a line. */
  starts?: boolean
}

/** A bar's onsets with the room to the next one, all voices together; one for an empty bar. */
export function onsets(beats: readonly SongBeat[], time: SongBar['time']) {
  const ats = [...new Set(beats.map((b) => b.at))].sort((a, b) => a - b)
  if (!ats.length) ats.push(0)
  return ats.map((at, i) => ({
    at,
    dur: Math.max(1, (ats[i + 1] ?? barTicks({ time })) - at),
    beats: beats.filter((b) => b.at === at),
  }))
}

export interface Col {
  at: number
  /** The middle of its notes, from the line's left edge. */
  x: number
  w: number
}
export interface LaidBar {
  bar: number
  x: number
  w: number
  cols: Col[]
}

/** A 16th's room in pixels; a value twice as long takes 1.42 times as much, as engravers space it. */
const SPACE = 18
const spaceFor = (dur: number) => SPACE * 1.42 ** Math.log2((dur * 4) / QUARTER)
/** The end of a section isn't pulled out over the whole line. */
const LOOSE = 1.35
const sum = (all: readonly number[]) => all.reduce((a, b) => a + b, 0)

/**
 * Bars into lines `room` wide: four, two or one a line (three only when a section ends there), each as wide as its
 * music needs, then stretched to fill the line. A bar with too much music for a line is wider than the room.
 * `head` is what a clef and key take at the start of every line.
 */
export function layOut(bars: readonly BarNeed[], room: number, head = 0): LaidBar[][] {
  const natural = bars.map((b) => b.cols.map((c) => Math.max(c.need, spaceFor(c.dur))))
  const signs = (b: BarNeed) => b.lead + b.trail
  const lines: LaidBar[][] = []
  let before = 1
  for (let i = 0; i < bars.length;) {
    const more = (k: number) => !!bars[i + k] && !bars[i + k]!.starts
    let n = 1
    let width = head + signs(bars[i]!) + sum(natural[i]!)
    while (n < 4 && more(n)) {
      width += signs(bars[i + n]!) + sum(natural[i + n]!)
      if (width > room) break
      n++
    }
    if (n === 3 && more(3)) n = 2
    const mine = bars.slice(i, i + n)
    const cols = natural.slice(i, i + n)
    const free = room - head - sum(mine.map(signs))
    const fill = free / sum(cols.flat())
    const stretch = more(n) ? fill : Math.min(fill, Math.max(LOOSE, before))
    before = Math.max(1, stretch)
    // Too tight: every onset gives up the same share of what it has over its least room.
    const least = sum(mine.flatMap((b) => b.cols.map((c) => c.need)))
    const squeeze = Math.max(0, (free - least) / (sum(cols.flat()) - least || 1))
    let x = 0
    lines.push(
      mine.map((b, k) => {
        const start = x
        x += (k ? 0 : head) + b.lead
        const laid = b.cols.map((c, j) => {
          const w = fill < 1 ? c.need + (cols[k]![j]! - c.need) * squeeze : cols[k]![j]! * stretch
          x += w
          return { at: c.at, x: x - w + (c.left ?? c.need / 2), w }
        })
        x += b.trail
        return { bar: b.bar, x: start, w: x - start, cols: laid }
      }),
    )
    i += n
  }
  return lines
}

/** Where a tick of the bar falls: on its onset, or between two in proportion. */
export function xAt({ x, w, cols }: LaidBar, tick: number): number {
  const i = Math.max(
    0,
    cols.findLastIndex((c) => c.at <= tick),
  )
  const from = cols[i]!
  // The end of a bar's last onset isn't known here: a chord change after it goes halfway to the bar line.
  const to = cols[i + 1] ?? { at: Infinity, x: x + w }
  if (tick <= from.at) return from.x
  return to.at === Infinity
    ? (from.x + to.x) / 2
    : from.x + ((tick - from.at) / (to.at - from.at)) * (to.x - from.x)
}

const MARK = { hammer: 'h', pull: 'p', 'slide-up': '/', 'slide-down': '\\' } as const

/**
 * A note as the tab writes it: its fret from the capo. A tied one stands in parentheses at the start of a bar and is
 * left out (`text` empty) inside it, as engravers do; of a bend held over the tie it writes what is new, its release.
 * `slur.to` is 1: the drawing measures the real distance.
 */
export function tabNote(n: SongNote, at: number, capo = 0): TabNote {
  const release = n.tech.includes('release')
  const slur = n.tech.find(isSlur)
  const fret = n.tech.includes('mute') ? 'x' : String(n.fret - capo)
  return {
    string: n.string,
    text: !n.tied ? fret : at ? '' : `(${fret})`,
    ...(n.bend && n.tech.includes('bend') ? { bend: n.bend, release } : release && { release }),
    ...(n.tech.includes('vibrato') && { vibrato: true }),
    ...(slur && { slur: { mark: MARK[slur as keyof typeof MARK], to: 1 } }),
  }
}

/** The next note struck on this note's string: its bar, its tick. Looked for to the end of the next bar. */
export function nextOnString(bars: SongTrack['bars'], bar: number, at: number, string: number) {
  for (const b of [bar, bar + 1])
    for (const beat of bars[b] ?? [])
      if (b > bar || beat.at > at) {
        const note = beat.notes.find((n) => n.string === string)
        if (note) return { bar: b, at: beat.at, note }
      }
  return undefined
}

/** General MIDI drums: the name, its place on the staff and its head (x for cymbals), as drum music is written. */
const DRUM: Record<number, [name: string, key: string, head?: 'x']> = {
  35: ['kick', 'f/4'],
  36: ['kick', 'f/4'],
  37: ['rim', 'c/5', 'x'],
  38: ['snare', 'c/5'],
  39: ['clap', 'c/5', 'x'],
  40: ['snare', 'c/5'],
  41: ['floor tom', 'a/4'],
  42: ['hi-hat', 'g/5', 'x'],
  43: ['floor tom', 'a/4'],
  44: ['hi-hat pedal', 'd/4', 'x'],
  45: ['low tom', 'd/5'],
  46: ['open hi-hat', 'g/5', 'x'],
  47: ['low tom', 'd/5'],
  48: ['high tom', 'e/5'],
  49: ['crash', 'a/5', 'x'],
  50: ['high tom', 'e/5'],
  51: ['ride', 'f/5', 'x'],
  52: ['crash', 'a/5', 'x'],
  53: ['ride', 'f/5', 'x'],
  55: ['crash', 'a/5', 'x'],
  57: ['crash', 'a/5', 'x'],
  59: ['ride', 'f/5', 'x'],
}
/** Any other percussion sits on the line above the staff. */
export const drumOf = (midi: number) => DRUM[midi] ?? (['percussion', 'a/5', 'x'] as const)

const NTH = ['', 'second', 'third', 'fourth']

/** A place in the bar, counted in its own beats (quarters at the longest): "Beat 2, third 16th". */
export function beatName(at: number, [, unit]: SongBar['time']): string {
  const tick = (4 * QUARTER) / Math.max(4, unit)
  const off = at % tick
  const beat = Math.floor(at / tick) + 1
  if (!off) return `Beat ${beat}`
  if (off % 240 === 0) return `Beat ${beat}, ${NTH[off / 240]} 16th`
  return unit <= 4 && off % 320 === 0 ? `Beat ${beat}, ${NTH[off / 320]} triplet` : `After beat ${beat}`
}

/** A bar's notes in words, one line for each time something is struck. */
export function barWords(song: Song, track: number, bar: number): string[] {
  const { bars, kind, capo } = song.tracks[track]!
  const { time } = song.bars[bar]!
  const words = (n: SongNote, at: number) => {
    if (kind === 'drums') return drumOf(n.midi)[0]
    if (!n.string) return spelledWithOctave(n.note, n.midi)
    const next = nextOnString(bars, bar, at, n.string)
    return noteWords(
      tabNote({ ...n, tied: undefined }, 0, capo),
      next && tabNote({ ...next.note, tied: undefined }, 0, capo),
    )
  }
  const lines = onsets(bars[bar] ?? [], time).flatMap(({ at, beats }) => {
    const moves = (n: SongNote) => n.tech.some((t) => t === 'bend' || t === 'release')
    const struck = beats.flatMap((b) => b.notes).filter((n) => !n.tied || moves(n))
    if (!struck.length) return []
    const stroke = beats.find((b) => b.stroke)?.stroke
    const what = [...new Set(struck.map((n) => words(n, at)))].join('; ')
    return [`${beatName(at, time)}${stroke ? `, ${stroke}stroke` : ''}: ${what}`]
  })
  return lines.length ? lines : ['Nothing is struck in this bar']
}
