import { Note } from 'tonal'
import { chord, QUALITIES } from './chords'
import { degreeToInterval, signs } from './intervals'
import { MAJOR_KEYS, SCALES } from './scales'
import type { TriadQuality } from './triads'
import type { Degree, Key } from './types'

/** The 12 degrees of a key, named the way ear training names them. */
export const CHROMATIC: Degree[] = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7']

export const DEGREE_SETS = {
  chordTones: { name: 'Chord tones: 1 3 5', degrees: ['1', '3', '5'] },
  major: { name: 'Major scale: 1 to 7', degrees: ['1', '2', '3', '4', '5', '6', '7'] },
  // b5, not #4: the blues scale's own spelling.
  blues: { name: 'Blues: 1 b3 4 b5 5 b7', degrees: ['1', 'b3', '4', 'b5', '5', 'b7'] },
  chromatic: { name: 'All 12', degrees: CHROMATIC },
} satisfies Record<string, { name: string; degrees: Degree[] }>

export type DegreeSetId = keyof typeof DEGREE_SETS

const mod = (n: number, m: number) => ((n % m) + m) % m
const chroma = (note: string) => Note.chroma(note)!
const spell = (tonic: string, degree: Degree) => Note.transpose(tonic, degreeToInterval(degree))

/** The MIDI note of a pitch class nearest `pitch` (a fractional MIDI pitch); a tie goes lower. */
const nearest = (pc: number, pitch: number) => pitch + mod(pc - pitch + 6, 12) - 6

/** A degree of the key as a note at the octave nearest `near`: ('G', '3', 60) → B at 59. */
export function degreeNote(tonic: string, degree: Degree, near: number) {
  const note = spell(tonic, degree)
  return { degree, note, midi: nearest(chroma(note), Math.round(near)) }
}

/** The tonic in the middle of the voice and the guitar, A2 to G#3 (MIDI 51 to 62): prompts sit from here up. */
export const homeMidi = (tonic: string) => degreeNote(tonic, '1', 57).midi

/** The degree a heard pitch is in the key, spelled from the key: ('C', 63) → b3, Eb. */
export function degreeOf(tonic: string, midi: number) {
  const degree = CHROMATIC[mod(midi - chroma(tonic), 12)]!
  return { degree, note: spell(tonic, degree) }
}

/** The scale tone of the key nearest a fractional MIDI pitch; a tie goes lower. */
export function snapToScale(key: Key, pitch: number) {
  const formula = SCALES[key.mode === 'major' ? 'major' : 'natural-minor'].formula
  let best = { degree: '1', note: key.tonic, midi: 0 }
  let dist = Infinity
  for (const degree of formula) {
    const note = spell(key.tonic, degree)
    const base = chroma(note)
    const midi = base + 12 * Math.round((pitch - base) / 12)
    for (const m of [midi - 12, midi, midi + 12]) {
      const d = Math.abs(m - pitch)
      if (d < dist || (d === dist && m < best.midi)) [best, dist] = [{ degree, note, midi: m }, d]
    }
  }
  return best
}

/** Intervals up to the octave, in tonal's names. */
export const INTERVALS = [
  { id: '2m', name: 'Minor 2nd', short: 'm2', semis: 1 },
  { id: '2M', name: 'Major 2nd', short: 'M2', semis: 2 },
  { id: '3m', name: 'Minor 3rd', short: 'm3', semis: 3 },
  { id: '3M', name: 'Major 3rd', short: 'M3', semis: 4 },
  { id: '4P', name: 'Perfect 4th', short: 'P4', semis: 5 },
  { id: '4A', name: 'Tritone', short: 'TT', semis: 6 },
  { id: '5P', name: 'Perfect 5th', short: 'P5', semis: 7 },
  { id: '6m', name: 'Minor 6th', short: 'm6', semis: 8 },
  { id: '6M', name: 'Major 6th', short: 'M6', semis: 9 },
  { id: '7m', name: 'Minor 7th', short: 'm7', semis: 10 },
  { id: '7M', name: 'Major 7th', short: 'M7', semis: 11 },
  { id: '8P', name: 'Octave', short: 'P8', semis: 12 },
] as const

export type IntervalId = (typeof INTERVALS)[number]['id']

/**
 * A prompt's root by the name that gives its notes the fewest sharps and flats (Ab to G, not G# to F##); a tie keeps
 * Db Eb F# Ab Bb, or takes the sharp when the prompt is `minor`.
 */
function rootName(midi: number, steps: string[], minor = false) {
  const usual = MAJOR_KEYS.find((k) => chroma(k) === mod(midi, 12))!
  const other = Note.enharmonic(usual)
  const more = signs(other, steps) - signs(usual, steps)
  return more < 0 || (more === 0 && minor && other.endsWith('#')) ? other : usual
}

/** Both notes of an interval from a root, the second spelled from the first: ('3m', 'up', 61) → C# E. */
export function intervalPrompt(id: IntervalId, dir: 'up' | 'down', rootMidi: number) {
  const step = dir === 'up' ? id : `-${id}`
  const from = rootName(rootMidi, ['1P', step])
  const semis = INTERVALS.find((i) => i.id === id)!.semis
  return {
    from: { note: from, midi: rootMidi },
    to: {
      note: Note.transpose(from, step),
      midi: rootMidi + (dir === 'up' ? semis : -semis),
    },
  }
}

/** A triad stacked up from a root, spelled from it: ('min', 57) → A C E at 57, 60 and 64. */
export function triadPrompt(quality: TriadQuality, rootMidi: number) {
  const { formula } = QUALITIES[quality]
  const root = rootName(rootMidi, formula.map(degreeToInterval), formula.includes('b3'))
  return chord(root, quality).notes.map((n) => ({
    ...n,
    midi: rootMidi + mod(chroma(n.note) - rootMidi, 12),
  }))
}
