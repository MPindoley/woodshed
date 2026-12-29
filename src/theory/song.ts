// A song in the app's own form, whatever it came from: a file Matt imported, a chart he typed, or a piece written for
// the app (CLAUDE.md, step 8.2). Written bars with their repeats; `playOrder` says how they are played.
import type { StyleId } from '../audio/styles'
import type { NoteTech } from './licks'
import type { NumberChord } from './numbers'
import type { Degree, Key, Tuning } from './types'

/** Ticks in a quarter note, the unit of time in a song: whole for 64ths, triplets, quintuplets and dots. */
export const QUARTER = 960

/** A chord of the chart, numbered from the song's key. */
export interface SongChord extends NumberChord {
  /** Ticks from the start of its bar. */
  at: number
  /** `push`: struck an 8th early (`pushTicks`), tied over the beat. `hold` (a diamond): struck once and left to ring. */
  hit?: 'push' | 'hold'
}

/** A written bar. */
export interface SongBar {
  /** Its meter: [6, 8] is 6/8. */
  time: readonly [beats: number, unit: number]
  /** The tempo from here on, in quarter notes a minute, where it changes. */
  bpm?: number
  /** The section that starts here: 'Verse'. */
  section?: string
  /** A repeat starts here (`|:`). */
  open?: true
  /** A repeat ends here (`:|`): how many times it is played in all, 2 or more. */
  close?: number
  /** Played only on these passes of its repeat: [1] is a first ending. */
  endings?: readonly number[]
  /** In order; empty when the chord before goes on. */
  chords: readonly SongChord[]
  /** N.C.: the band sits out. */
  silent?: true
}

export interface SongNote {
  /** 1 = the highest string; 0 on a track that isn't played on strings. */
  string: number
  fret: number
  midi: number
  /** Spelled in the song's key, with its degree from the key's tonic. */
  note: string
  degree: Degree
  tech: readonly NoteTech[]
  /** A bend's target in semitones above the fretted pitch. */
  bend?: number
  /** Tied from the note before: it goes on, and isn't struck again. */
  tied?: true
}

/** Notes struck together, or a rest (`notes` empty), with the value they are written in. */
export interface SongBeat {
  /** Ticks from the start of its bar, and how long it lasts. */
  at: number
  dur: number
  /** The written value: 1 a whole note, 4 a quarter, 16 a 16th… */
  value: 1 | 2 | 4 | 8 | 16 | 32 | 64
  dots: 0 | 1 | 2
  /** [3, 2]: three in the time of two. */
  tuplet?: readonly [number, number]
  /** 0 for the main voice. Voices overlap in time. */
  voice: number
  notes: readonly SongNote[]
  stroke?: 'down' | 'up'
}

export interface SongTrack {
  name: string
  /** `strings` has tab; `drums` has General MIDI drum numbers as `midi`; `other` is a voice, keys, horns… */
  kind: 'strings' | 'other' | 'drums'
  /** Of a `strings` track. */
  tuning?: Tuning
  capo?: number
  /** One entry a written bar, its beats by time, voices together. */
  bars: readonly (readonly SongBeat[])[]
}

export interface Song {
  id: string
  title: string
  source: 'file' | 'typed' | 'piece' | 'idea'
  /** Date.now() when it was added; 0 for a piece. */
  time: number
  key: Key
  /** Quarter notes a minute at the start. */
  bpm: number
  /** The band that plays its chords; without one only its tracks sound. */
  style?: StyleId
  bars: readonly SongBar[]
  /** None in a typed chart. */
  tracks: readonly SongTrack[]
  /** A typed chart as Matt typed it. */
  text?: string
  /** What the file had that the app leaves out, in words. */
  left?: readonly string[]
  /** A piece's course level, and one line on what it practices. */
  level?: number
  about?: string
}

/** The place in `tracks` of the song's guitar: the first part with six strings or more. -1 without one. */
export const guitarOf = (song: Song) =>
  song.tracks.findIndex((t) => t.kind === 'strings' && (t.tuning?.strings.length ?? 6) > 5)

export const barTicks = ({ time: [beats, unit] }: Pick<SongBar, 'time'>) => (beats * 4 * QUARTER) / unit

/** 3/8, 6/8, 9/8 and 12/8 are felt in dotted quarters, whatever the style. */
export const inThrees = ({ time: [beats, unit] }: Pick<SongBar, 'time'>) => unit === 8 && beats % 3 === 0

/** Ticks a push comes ahead of its beat: an 8th, which in a style that swings in triplets (`steps` 3) is the last of them. */
export const pushTicks = (bar: Pick<SongBar, 'time'>, steps: number) =>
  steps === 3 && !inThrees(bar) ? QUARTER / 3 : QUARTER / 2

/** More bars than this is a file gone wrong, not a song. */
const LONGEST = 4000

/**
 * The written bars in the order they are played: repeats taken, each ending on its passes. A `close` without an `open`
 * goes back to the end of the repeat before it, or the top.
 * shortcut: D.C., D.S. and coda jumps aren't followed (`left` says so); add them when a song of his needs one.
 */
export function playOrder(bars: readonly SongBar[]): number[] {
  const out: number[] = []
  let start = 0
  let pass = 1
  /** The repeat has been played through; its last ending may still follow. */
  let over = false
  for (let i = 0; i < bars.length && out.length < LONGEST;) {
    const bar = bars[i]!
    if ((over && !bar.endings) || (bar.open && i !== start)) {
      start = i
      pass = 1
      over = false
    }
    const skipped = !!bar.endings && !bar.endings.includes(pass)
    if (!skipped) out.push(i)
    if (bar.close) {
      if (!skipped && pass < bar.close) {
        pass++
        over = false
        i = start
        continue
      }
      over = true
    }
    i++
  }
  return out
}

/** A bar as it is played: which written one, and its times in seconds from the first bar's start. */
export interface PlayedBar {
  bar: number
  start: number
  length: number
  /** Seconds a tick, at this bar's tempo. */
  tick: number
}

/** These written bars, one after another, at `speed` (1 = as written; 0.5 = half as fast). */
export function timeline(song: Song, order: readonly number[], speed = 1): PlayedBar[] {
  const tempo: number[] = []
  song.bars.forEach((b, i) => tempo.push(b.bpm ?? tempo[i - 1] ?? song.bpm))
  let start = 0
  return order.map((bar) => {
    const tick = 60 / (tempo[bar]! * speed) / QUARTER
    const length = barTicks(song.bars[bar]!) * tick
    start += length
    return { bar, start: start - length, length, tick }
  })
}

export interface Section {
  name: string
  /** Written bars, `to` not included. */
  from: number
  to: number
}

/** The song's sections in written order; bars before the first name are 'Start'. */
export function sectionsOf(bars: readonly SongBar[]): Section[] {
  const out: Section[] = []
  bars.forEach((b, i) => {
    if (b.section || !i) out.push({ name: b.section ?? 'Start', from: i, to: bars.length })
    if (b.section && out.length > 1) out.at(-2)!.to = i
  })
  return out
}

/** The bar that leads into this one on paper: the one written before, or, into a later ending, the one before the first. */
export function barBefore(bars: readonly SongBar[], bar: number): number {
  const same = (i: number) => !bars[i - 1]!.close && String(bars[i - 1]!.endings) === String(bars[i]!.endings)
  const after = (i: number) => !!bars[i]?.endings && !!bars[i - 1]?.endings && !bars[i]!.open
  if (!after(bar) || same(bar)) return bar - 1
  let first = bar
  while (after(first)) first--
  // A repeat of endings alone: they lead into each other.
  return bars[first]!.open || !first ? bar - 1 : first - 1
}

/**
 * Where the chord that sounds at a tick is written: its bar and its place there. A bar without one goes on with the
 * chord of the bar that leads into it, over silent bars too; before tick 0, that one is asked for.
 */
export function chordPlace(
  bars: readonly SongBar[],
  bar: number,
  at = 0,
): [bar: number, chord: number] | undefined {
  let chord = bars[bar]?.chords.findLastIndex((c) => c.at <= at) ?? -1
  while (chord < 0 && bar > 0) {
    bar = barBefore(bars, bar)
    chord = bars[bar]!.chords.length - 1
  }
  return chord < 0 ? undefined : [bar, chord]
}

/** The chord at a tick of a bar: on every pass the same, as its notes are. */
export function chordAt(bars: readonly SongBar[], bar: number, at = 0): SongChord | undefined {
  const place = chordPlace(bars, bar, at)
  return place && bars[place[0]]!.chords[place[1]]
}
