import { Note } from 'tonal'
import type { NeckOptions } from './fretboard'
import { triads, type StringSet, type TriadQuality } from './triads'
import type { FretNote } from './types'

export interface Motion {
  /** Semitones each voice moves, low voice first. */
  moves: number[]
  total: number
  largest: number
  /** Notes of the second chord that were already sounding in the first. */
  common: string[]
}

const byPitch = (v: FretNote[]) => [...v].sort((a, b) => a.midi - b.midi)

/** Pair voices by string when both chords use the same strings, otherwise by pitch order. */
export function motion(a: FretNote[], b: FretNote[]): Motion {
  if (a.length !== b.length) throw new Error('Voice leading needs the same number of voices')
  const sameStrings = a.every((n, i) => n.string === b[i]!.string)
  const [from, to] = sameStrings ? [a, b] : [byPitch(a), byPitch(b)]
  const moves = to.map((n, i) => n.midi - from[i]!.midi)
  const abs = moves.map(Math.abs)
  const held = new Set(a.map((n) => Note.chroma(n.note)))
  return {
    moves,
    total: abs.reduce((s, m) => s + m, 0),
    largest: Math.max(...abs),
    common: to.filter((n) => held.has(Note.chroma(n.note))).map((n) => n.note),
  }
}

const lowFret = (v: FretNote[]) => Math.min(...v.map((n) => n.fret))

/** Least total motion; ties go to the smallest largest move, then the lower fret. */
export function closest(from: FretNote[], candidates: FretNote[][]): FretNote[] {
  const score = (v: FretNote[]) => {
    const m = motion(from, v)
    return [m.total, m.largest, lowFret(v)]
  }
  return candidates.reduce((best, v) => {
    const [s, b] = [score(v), score(best)]
    const i = s.findIndex((x, k) => x !== b[k])
    return i >= 0 && s[i]! < b[i]! ? v : best
  })
}

/** Walk a progression, taking the closest candidate each step; starts from `start` or the lowest-reaching one. */
export function leadThrough(candidates: FretNote[][][], start?: FretNote[]): FretNote[][] {
  const path: FretNote[][] = []
  candidates.forEach((options, i) => {
    const prev = path[i - 1]
    if (!options.length) throw new Error(`No voicing for chord ${i + 1}`)
    path.push(
      prev
        ? closest(prev, options)
        : (start ?? options.reduce((a, b) => (highFret(b) < highFret(a) ? b : a))),
    )
  })
  return path
}

const highFret = (v: FretNote[]) => Math.max(...v.map((n) => n.fret))

/** Voice-lead a triad progression on one string set, starting from `start` or the lowest voicing. */
export function voiceLead(
  chords: { root: string; quality: TriadQuality }[],
  set: StringSet,
  start?: FretNote[],
  opts: NeckOptions = {},
): FretNote[][] {
  const options = (c: (typeof chords)[number]) =>
    ([0, 1, 2] as const).flatMap((inv) => triads(c.root, c.quality, inv, set, opts))
  return leadThrough(chords.map(options), start)
}
