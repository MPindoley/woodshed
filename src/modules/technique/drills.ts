// The Technique Lab's drills (CLAUDE.md 2026-12-22): what each asks, and its notes in the week's key, spelled from
// the key so the neck colors them by degree.
import { Note } from 'tonal'
import type { PitchPoint } from '../../audio/dsp/track'
import type { TechniqueId } from '../../practice/vocab'
import { degreeToInterval } from '../../theory/intervals'
import { midiAt, neck, type NeckOptions } from '../../theory/fretboard'
import { scale } from '../../theory/scales'
import type { Degree, FretNote } from '../../theory/types'
import { voicings } from '../../theory/voicings'

export type Guitar = 'electric' | 'acoustic'

export interface TechDrill {
  title: string
  /** One line: what passes. */
  goal: string
  /** One line: how to play it. */
  how: string
}

export const TECH: Record<TechniqueId, TechDrill> = {
  bend: {
    title: 'Bends',
    goal: 'Bend up to the target and hold it in tune (±20¢) for 300 ms.',
    how: 'Play the target fretted first to hear it, then bend up to it with three fingers behind the note.',
  },
  vibrato: {
    title: 'Vibrato',
    goal: 'Hold a steady vibrato on the target width and speed for 3 cycles or more.',
    how: 'Push and release the string from the wrist, always back to the note: never under it.',
  },
  legato: {
    title: 'Legato trill',
    goal: 'Trill the two notes, picking only the first: hammer on, pull off.',
    how: 'Keep the first finger down; hammer the third onto the string and pull it off sideways.',
  },
  slide: {
    title: 'Slides',
    goal: 'Slide up two frets in one pick and let the top note ring for 300 ms.',
    how: 'Keep the pressure on as the finger travels, so the note never stops sounding.',
  },
  'double-stop': {
    title: 'Double stops',
    goal: 'Walk the key in pairs, two strings at once, up to the 5 (or the last fret) and back.',
    how: 'Pick both strings together; mute the string between them with the fretting finger when there is one.',
  },
  rake: {
    title: 'Rakes',
    goal: 'Rake through the muted strings into one clean note.',
    how: 'Rest the fretting fingers on the lower strings, drag the pick through them in one stroke and land on the note.',
  },
  hybrid: {
    title: 'Hybrid picking',
    goal: 'Pick the bass, then pluck the top strings with your middle and ring fingers.',
    how: 'Hold the pick as usual; the middle finger takes string 2, the ring finger string 1.',
  },
  mute: {
    title: 'Palm muting',
    goal: 'Palm-muted 8ths in time with the click.',
    how: 'Rest the edge of the picking hand on the strings just in front of the bridge: a short, thick thud.',
  },
  travis: {
    title: 'Travis picking',
    goal: 'The thumb alternates the bass on every beat while the fingers fill in between.',
    how: 'Thumb on the root, then the string-4 note, on each click; index and middle on strings 2 and 1 between.',
  },
  fingerstyle: {
    title: 'Fingerstyle arpeggios',
    goal: 'An even arpeggio across the chord, each finger on its own string, the bass ringing under it.',
    how: 'Thumb (p) on the bass, index (i) string 3, middle (m) string 2, ring (a) string 1.',
  },
  percussion: {
    title: 'Thumb percussion',
    goal: 'Thumb bass on 1 and 3, a thumb slap on the strings on 2 and 4.',
    how: 'On 2 and 4, let the side of the thumb fall onto the strings over the soundhole so they slap the frets.',
  },
}

/** Whether a pick began at or after `since` (audio-clock seconds): this try's own, not a demo or the last try's. */
export const pickSince = (track: PitchPoint[], since: number) => (track[0]?.t ?? -Infinity) >= since

/** Each guitar's drills, in teaching order (the guitar picked at Today's Start chooses the set). */
export const GUITAR_DRILLS: Record<Guitar, readonly TechniqueId[]> = {
  electric: ['bend', 'vibrato', 'legato', 'slide', 'double-stop', 'rake', 'hybrid', 'mute'],
  acoustic: ['travis', 'fingerstyle', 'percussion', 'bend', 'vibrato'],
}

/** Bend targets in semitones; an acoustic's heavier strings take half bends only. */
export const BENDS = [
  [1, '½ step'],
  [2, 'Whole step'],
  [3, '1½ steps'],
] as const

type Neck = NeckOptions

/** Every drill is written for standard tuning, whatever the neck is set to (`Frame` says so): only frets and capo count. */
const neckOf = ({ frets, capo }: Neck) => neck({ frets, capo })

const spell = (key: string, degree: Degree) => Note.transpose(key, degreeToInterval(degree))

/** A key's degree on one string, at its lowest fret at or above `from`. Any `from` but 0 asks for a fretted note: a string open at the capo can't bend, slide or shake. */
export function noteOn(key: string, string: number, degree: Degree, neck: Neck, from = 5): FretNote {
  const { tuning, capo } = neckOf(neck)
  const note = spell(key, degree)
  const open = midiAt(tuning, string, 0)
  const low = Math.max(from, from ? capo + 1 : capo)
  const fret = low + ((((Note.chroma(note) - open - low) % 12) + 12) % 12)
  return { string, fret, midi: open + fret, note, degree }
}

/** The note `semis` above `n` on the same string, spelled as the key's `degree`. */
const above = (key: string, n: FretNote, semis: number, degree: Degree): FretNote => ({
  string: n.string,
  fret: n.fret + semis,
  midi: n.midi + semis,
  note: spell(key, degree),
  degree,
})

/** A bend on the B string (frets 5 and up): ½ step 3 → 4, whole step 2 → 3, 1½ steps 2 → 4. */
export function bendNotes(key: string, semis: number, neck: Neck) {
  const [from, to] = semis === 1 ? ['3', '4'] : semis === 2 ? ['2', '3'] : ['2', '4']
  const start = noteOn(key, 2, from, neck)
  return { from: start, to: above(key, start, semis, to) }
}

/** The held note for vibrato: the tonic on the B string. */
export const vibratoNote = (key: string, neck: Neck) => noteOn(key, 2, '1', neck)

/** A slide up a whole step on the G string, 1 → 2. */
export function slideNotes(key: string, neck: Neck) {
  const from = noteOn(key, 3, '1', neck)
  return { from, to: above(key, from, 2, '2') }
}

/** Eight notes of a hammer-on and pull-off trill between the 1 and 2 on the G string. */
export function trill(key: string, neck: Neck): FretNote[] {
  const { from, to } = slideNotes(key, neck)
  return Array.from({ length: 8 }, (_, i) => (i % 2 ? to : from))
}

/** The rake's landing note: the 5 on the top string. */
export const rakeNote = (key: string, neck: Neck) => noteOn(key, 1, '5', neck)

/**
 * The key's diatonic 3rds (strings 3-2) or 6ths (strings 3-1, string 2 muted between), the lower note walking
 * 1 2 3 4 5 and back down from the tonic's lowest fret on the G string. It turns round early at the last fret.
 */
export function doubleStops(key: string, kind: 'thirds' | 'sixths', neck: Neck): FretNote[][] {
  const { tuning, frets } = neckOf(neck)
  const notes = scale(key, 'major')
  const top = kind === 'thirds' ? 2 : 1
  const tonic = noteOn(key, 3, '1', neck, 0)
  const pair = (i: number): FretNote[] => {
    const lo = notes[i]!
    const midi = tonic.midi + ((Note.chroma(lo.note) - tonic.midi + 120) % 12)
    const hi = notes[(i + (kind === 'thirds' ? 2 : 5)) % 7]!
    const hiMidi = midi + 1 + ((Note.chroma(hi.note) - midi - 1 + 120) % 12)
    const at = (string: number, m: number) => m - midiAt(tuning, string, 0)
    return [
      { string: 3, fret: at(3, midi), midi, ...lo },
      { string: top, fret: at(top, hiMidi), midi: hiMidi, ...hi },
    ]
  }
  const up = [0, 1, 2, 3, 4].map(pair).filter((p) => p.every((n) => n.fret <= frets))
  return [...up, ...up.slice(0, -1).reverse()]
}

/**
 * The key's major chord low on the neck with its root in the bass on string 5 or 6 and strings 3, 2 and 1 played:
 * an open shape where there is one. Low string first.
 */
export function chordShape(key: string, neck: Neck): FretNote[] {
  const all = [
    [5, 4, 3, 2, 1],
    [6, 5, 4, 3, 2, 1],
  ].flatMap((strings) => voicings(key, 'maj', { ...neckOf(neck), strings }))
  // Lowest on the neck first, then the most open strings.
  const top = (v: (typeof all)[number]) =>
    100 * Math.max(...v.notes.map((n) => n.fret)) + v.notes.reduce((s, n) => s + n.fret, 0)
  return all.reduce((a, b) => (top(b) < top(a) ? b : a)).notes
}

/**
 * A picking pattern on the chord, one step per note: fingerstyle p i m a m i; hybrid picks the bass and plucks
 * strings 2 1 2; Travis in 8ths, the thumb alternating the root and the string-4 note on the beats with strings 2
 * and 1 between.
 */
export function pattern(shape: FretNote[], kind: 'fingerstyle' | 'hybrid' | 'travis'): FretNote[][] {
  const on = (s: number) => shape.find((n) => n.string === s)
  const bass = shape[0]
  const steps = {
    fingerstyle: [bass, on(3), on(2), on(1), on(2), on(3)],
    hybrid: [bass, on(2), on(1), on(2), bass, on(2), on(1), on(2)],
    travis: [bass, on(2), on(4), on(1), bass, on(2), on(4), on(1)],
  }[kind]
  return steps.filter((n) => n !== undefined).map((n) => [n])
}
