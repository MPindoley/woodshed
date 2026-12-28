// Standard notation from a lick's grid: note values per bar, and pitches as VexFlow writes them.
import { Note } from 'tonal'
import { spelledWithOctave } from '../../audio/check'
import { isSlide, isSlur, spellFrom, type LickNote } from '../../theory/licks'
import type { ScaleId } from '../../theory/scales'

/** A lick's note as the staff shows it: a bent one at the pitch it reaches, `grace` the fretted one before it. */
export interface Written extends LickNote {
  grace?: Pick<LickNote, 'note' | 'midi'>
}

/** One written note, chord or rest (`notes` empty): its value, and whether it is tied from the one before. */
export interface Piece {
  notes: Written[]
  /** VexFlow duration: 'w' 'h' 'q' '8' '16'. */
  dur: string
  dots: number
  tied: boolean
  /** Where it starts, in grid steps from the lick's. */
  at: number
}

/**
 * The lick's notes as written, low pitch first at each onset. A bend is its target with the fretted pitch as a grace
 * note; its release is a note of its own for the last half (where `pluck` lets the string down), slurred from it.
 */
export function writtenNotes(notes: readonly LickNote[], tonic: string, scale: ScaleId): Written[] {
  return notes
    .flatMap((n): Written[] => {
      if (!n.bend) return [n]
      const midi = n.midi + n.bend
      const { bend, ...fretted } = n
      const up = { ...fretted, midi, ...spellFrom(tonic, midi, scale), fret: n.fret + bend, grace: n }
      const tech = n.tech.filter((t) => t !== 'bend' && t !== 'release')
      const half = Math.ceil(n.dur / 2)
      // shortcut: a one-step bend and release is written as the bend alone, until a lick needs a grace note after it.
      if (!n.tech.includes('release') || half === n.dur) return [{ ...up, tech }]
      return [
        { ...up, tech: ['pull'], dur: half },
        { ...fretted, tech, at: n.at + half, dur: n.dur - half },
      ]
    })
    .sort((a, b) => a.at - b.at || a.midi - b.midi)
}

export interface Link {
  kind: 'slur' | 'slide'
  /** The pieces it joins (places in the flat list) and the note of each it starts and ends on. */
  from: number
  to: number
  heads: [number, number]
}

/** The slurs (hammer-ons, pull-offs) and slide lines, each to the next note on the same string. */
export function links(flat: readonly Piece[]): Link[] {
  const notes = [...new Set(flat.flatMap((p) => p.notes))]
  const out: Link[] = []
  for (const n of notes) {
    const mark = n.tech.find(isSlur)
    const next = mark && notes.find((x) => x.string === n.string && x.at > n.at)
    if (!next) continue
    const has = (x: Written) => (p: Piece) => p.notes.includes(x)
    const kind = isSlide(mark) ? 'slide' : 'slur'
    // A slur covers the whole of a tied note; a slide's line leaves its last head.
    const from = kind === 'slide' ? flat.findLastIndex(has(n)) : flat.findIndex(has(n))
    const to = flat.findIndex(has(next))
    if (kind === 'slur' && out.some((l) => l.kind === kind && l.from === from && l.to === to)) continue
    out.push({ kind, from, to, heads: [flat[from]!.notes.indexOf(n), flat[to]!.notes.indexOf(next)] })
  }
  return out
}

// Steps → note value: 16ths in 4/4, 8ths in 12/8 (triplet licks).
const VALUE: Record<number, Record<number, [string, number]>> = {
  4: { 1: ['16', 0], 2: ['8', 0], 3: ['8', 1], 4: ['q', 0], 8: ['h', 0], 16: ['w', 0] },
  3: { 1: ['8', 0], 2: ['q', 0], 3: ['q', 1], 6: ['h', 1], 12: ['w', 1] },
}

/** A span of steps cut into writable values: whole beats from a beat (a half from beats 1 and 3), else to the beat. */
function split(start: number, len: number, perBeat: number): [number, number][] {
  const bar = 4 * perBeat
  const out: [number, number][] = []
  while (len > 0) {
    const pos = start % bar
    let l = Math.min(len, bar - pos)
    if (pos % perBeat === 0 && l >= perBeat)
      l = pos === 0 && l >= bar ? bar : pos % (2 * perBeat) === 0 && l >= 2 * perBeat ? 2 * perBeat : perBeat
    else l = Math.min(l, perBeat - (pos % perBeat))
    out.push([start, l])
    start += l
    len -= l
  }
  return out
}

/**
 * The lick as written notes, bar by bar (4/4, or 12/8 for triplets): rests before the first note and to the end of
 * the last bar, each note held to the next onset and tied over beats and bar lines where one value can't say it.
 * `rests`: a note lasts as long as it says, with a rest from there to the next onset (a line to read).
 */
export function pieces(notes: readonly Written[], perBeat: number, rests = false): Piece[][] {
  const bar = 4 * perBeat
  const onsets = [...new Set(notes.map((n) => n.at))].sort((a, b) => a - b)
  const end = Math.max(...notes.map((n) => n.at + n.dur))
  const spans = [
    { start: 0, len: onsets[0]!, notes: [] as Written[] },
    ...onsets.flatMap((at, i) => {
      const here = notes.filter((n) => n.at === at)
      const gap = (onsets[i + 1] ?? end) - at
      const len = rests ? Math.min(gap, Math.max(...here.map((n) => n.dur))) : gap
      return [
        { start: at, len, notes: here },
        { start: at + len, len: gap - len, notes: [] },
      ]
    }),
    { start: end, len: Math.ceil(end / bar) * bar - end, notes: [] },
  ]
  const bars: Piece[][] = []
  for (const s of spans)
    split(s.start, s.len, perBeat).forEach(([start, len], i) => {
      const [dur, dots] = VALUE[perBeat]![len]!
      ;(bars[Math.floor(start / bar)] ??= []).push({
        notes: s.notes,
        dur,
        dots,
        tied: i > 0 && s.notes.length > 0,
        at: start,
      })
    })
  return bars
}

/** A note as VexFlow keys it, spelled from its name, an octave above the sound (guitar music is written up one). */
export function writtenKey(n: Pick<LickNote, 'note' | 'midi'>) {
  const { letter, acc, oct } = Note.get(spelledWithOctave(n.note, n.midi))
  return `${letter.toLowerCase()}${acc}/${oct! + 1}`
}

export const keySignature = (tonic: string, minor: boolean) => `${tonic}${minor ? 'm' : ''}`
