// A track as standard notation writes it: clef, octave, accidentals, bends (pure; `engrave.ts` draws it).
import { Note } from 'tonal'
import { spelledWithOctave } from '../../audio/check'
import { KEY_SIGNATURES } from '../../theory/keys'
import { spellFrom } from '../../theory/licks'
import type { SongBeat, SongNote, SongTrack } from '../../theory/song'
import type { Key } from '../../theory/types'
import { drumOf } from './sheet'

export interface Clef {
  sign: 'treble' | 'bass' | 'percussion'
  /** Octaves it is written above its sound: guitar and bass music is written one up. */
  up: number
}

/** A guitar's treble clef or a bass's bass clef, both written an octave up; any other part as it sounds. */
export function clefOf({ kind, tuning, bars }: SongTrack): Clef {
  if (kind === 'drums') return { sign: 'percussion', up: 0 }
  if (kind === 'strings')
    return { sign: (Note.midi(tuning?.strings.at(-1) ?? 'E4') ?? 64) < 52 ? 'bass' : 'treble', up: 1 }
  const all = bars.flat().flatMap((b) => b.notes.map((n) => n.midi))
  return { sign: all.length && all.reduce((a, b) => a + b) / all.length < 57 ? 'bass' : 'treble', up: 0 }
}

/** The key as VexFlow names it, and its sharps or flats. A key past seven of them is written without. */
export function signatureFor({ tonic, mode }: Key): { name: string; signs: readonly string[] } {
  const major = mode === 'major' ? tonic : Note.transpose(tonic, '3m')
  const found = KEY_SIGNATURES.find((k) => k.tonic === major)
  return { name: found ? major : 'C', signs: found?.accidentals ?? [] }
}

/** A note as the staff shows it: a bent one at the pitch it reaches, `grace` the fretted one before it. */
export interface WrittenNote extends SongNote {
  grace?: Pick<SongNote, 'note' | 'midi'>
}
export interface WrittenBeat extends SongBeat {
  notes: readonly WrittenNote[]
}

/**
 * The bar with its bends written out: the pitch reached, after the fretted one as a grace note. A single note's
 * release takes the second half of its beat, slurred. (A quarter-tone bend stays the note it is.)
 * shortcut: a bend held over a tie is written back at its fretted pitch; look at the note before if a song needs it.
 */
export function writeBends(beats: readonly SongBeat[], { tonic, mode }: Key): WrittenBeat[] {
  const bent = (n: SongNote): WrittenNote => {
    const up = Math.floor(n.bend ?? 0)
    if (!up) return n
    const midi = n.midi + up
    return { ...n, midi, ...spellFrom(tonic, midi, mode === 'major' ? 'major' : 'natural-minor'), grace: n }
  }
  return beats.flatMap((b): WrittenBeat[] => {
    const [n] = b.notes
    const whole = { ...b, notes: b.notes.map(bent) }
    if (
      b.notes.length !== 1 ||
      !n!.tech.includes('release') ||
      b.dots ||
      b.value > 32 ||
      !whole.notes[0]!.grace
    )
      return [whole]
    const half = { ...b, dur: b.dur / 2, value: (b.value * 2) as SongBeat['value'] }
    return [
      { ...half, notes: [{ ...whole.notes[0]!, tech: ['pull'] }] },
      {
        ...half,
        at: b.at + b.dur / 2,
        notes: [{ ...n!, bend: undefined, tech: n!.tech.filter((t) => t !== 'bend' && t !== 'release') }],
      },
    ]
  })
}

/** A head on the staff. */
export interface Head {
  note: WrittenNote
  /** 'f#/4', or 'g/5/x' for a cross. */
  key: string
  /** Its line: 1 is the staff's lowest, 5 its highest, 5.5 the space over it. */
  line: number
  /** The accidental to print before it. */
  sign?: string
}

const LETTERS = 'cdefgab'
/** The step of each clef's lowest line (E4, G2), counted in letters from C0. */
const LOWEST = { treble: 4 * 7 + 2, percussion: 4 * 7 + 2, bass: 2 * 7 + 4 }

/** A pitch as a key and a line of this clef's staff. */
export function placeOn({ sign, up }: Clef, n: Pick<SongNote, 'note' | 'midi'>) {
  const { letter, acc, oct } = Note.get(spelledWithOctave(n.note, n.midi))
  const octave = oct! + up
  const step = octave * 7 + LETTERS.indexOf(letter.toLowerCase())
  return {
    letter: letter.toLowerCase(),
    acc,
    octave,
    key: `${letter.toLowerCase()}${acc}/${octave}`,
    line: 1 + (step - LOWEST[sign]) / 2,
  }
}

/**
 * The heads of each beat, low to high, with the accidentals the bar needs: one prints where the note differs from the
 * signature or from the last of its line in the bar; a tied note prints none.
 */
export function headsOf(
  beats: readonly WrittenBeat[],
  clef: Clef,
  signs: readonly string[],
): Map<WrittenBeat, Head[]> {
  const now = new Map<string, string>()
  const out = new Map<WrittenBeat, Head[]>()
  for (const b of [...beats].sort((a, b) => a.at - b.at || a.voice - b.voice)) {
    const heads = b.notes.map((note): Head => {
      if (clef.sign === 'percussion') {
        const [, key, head] = drumOf(note.midi)
        const [letter, octave] = key.split('/') as [string, string]
        const step = Number(octave) * 7 + LETTERS.indexOf(letter)
        return { note, key: head ? `${key}/x` : key, line: 1 + (step - LOWEST.percussion) / 2 }
      }
      const { letter, acc, octave, key, line } = placeOn(clef, note)
      const at = `${letter}${octave}`
      const was = now.get(at) ?? signs.find((s) => s[0]!.toLowerCase() === letter)?.slice(1) ?? ''
      const shows = !note.tied && acc !== was
      if (shows) now.set(at, acc)
      return {
        note,
        key: note.tech.includes('mute') ? `${key}/x` : key,
        line,
        ...(shows && { sign: acc || 'n' }),
      }
    })
    heads.sort((a, b) => a.line - b.line)
    // Two drums of one name and place, or a unison on two strings, share a head.
    out.set(
      b,
      heads.filter((h, i) => h.key !== heads[i - 1]?.key),
    )
  }
  return out
}
