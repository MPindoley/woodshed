import { Note } from 'tonal'
import { degreeOf } from '../theory/ear'
import { degreeToInterval } from '../theory/intervals'
import type { Degree } from '../theory/types'
import { STRUM_PASS, voicingMatch } from './dsp/voicing'

/** A note matches within this many cents of the expected MIDI note. */
export const IN_TUNE_CENTS = 20

/** An expected note: its spelling (no octave), pitch, and degree in the key or chord on show (none without one). */
export interface Expected {
  note: string
  midi: number
  degree?: Degree
}

/** 'B#' at MIDI 60 is B#3: the octave follows the letter, not the pitch. */
export const spelledWithOctave = (note: string, midi: number) =>
  `${note}${Math.floor((midi - Note.get(note).alt) / 12) - 1}`

/**
 * A heard pitch by name, for the notes on show (a key's tonic will do): one of them as they spell it, any other as
 * its degree from the root they are measured from. Only with no key or chord is it a sharp, or a flat beside a note
 * asked for as one. Where the degree alone would need a double accidental it reads as the plain note.
 */
export function heardName(midi: number, shown: readonly { note: string; degree?: Degree }[] = []): string {
  const same = shown.find((n) => Note.chroma(n.note) === midi % 12)
  if (same) return spelledWithOctave(same.note, midi)
  const [ref] = shown
  if (!ref?.degree) return ref?.note.endsWith('b') ? Note.fromMidi(midi) : Note.fromMidiSharps(midi)
  const { note } = degreeOf(Note.transpose(ref.note, `-${degreeToInterval(ref.degree)}`), midi)
  return spelledWithOctave(/bb|##/.test(note) ? Note.simplify(note) : note, midi)
}

const names = (v: Expected[]) => v.map((n) => spelledWithOctave(n.note, n.midi)).join(' ')

/**
 * Arpeggio check: one more heard note against the voicings that would answer the prompt (the same shape can sit
 * in two octaves). Right notes count once each, in any order; a voicing with every note heard passes. A wrong
 * note only gets named: the mic can pass an answer, never fail it.
 */
export function checkNote(heard: { midi: number; cents: number }, voicings: Expected[][], got: number[]) {
  const match = voicings.flat().find((n) => n.midi === heard.midi)
  if (!match) {
    const near = voicings.reduce((a, b) =>
      Math.abs(b[0]!.midi - heard.midi) < Math.abs(a[0]!.midi - heard.midi) ? b : a,
    )
    return { got, pass: false, message: `Heard ${heardName(heard.midi, near)}, expected ${names(near)}` }
  }
  const off = Math.round(heard.cents)
  if (Math.abs(off) > IN_TUNE_CENTS) {
    return { got, pass: false, message: `Right note, ${Math.abs(off)}¢ ${off > 0 ? 'sharp' : 'flat'}` }
  }
  const now = got.includes(heard.midi) ? got : [...got, heard.midi]
  const best = Math.max(...voicings.map((v) => v.filter((n) => now.includes(n.midi)).length))
  const size = voicings.find((v) => v.includes(match))!.length
  const pass = voicings.some((v) => v.every((n) => now.includes(n.midi)))
  const message = pass
    ? 'Heard it'
    : `Heard ${spelledWithOctave(match.note, match.midi)} (${best} of ${size})`
  return { got: now, pass, message }
}

/** Strum check: a soft score against the best-matching voicing; below the pass mark the app is only unsure. */
export function checkStrum(semis: number[], voicings: Expected[][]) {
  const score = Math.max(
    ...voicings.map((v) =>
      voicingMatch(
        semis,
        v.map((n) => n.midi),
      ),
    ),
  )
  const pass = score >= STRUM_PASS
  return { pass, score, message: pass ? 'Heard it' : 'Not sure, try again' }
}
