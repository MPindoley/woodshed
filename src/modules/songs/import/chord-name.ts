// Chord names as files write them ("Am7/G", "F#ø", "C△7", "E7(#9)"), read into the app's own qualities.
import { Note } from 'tonal'
import { QUALITIES, type QualityId } from '../../../theory/chords'
import { degreeBetween } from '../../../theory/intervals'
import { spellFrom } from '../../../theory/licks'
import type { SongChord } from '../../../theory/song'
import type { Degree, Key } from '../../../theory/types'

export interface NamedChord {
  root: string
  quality: QualityId
  bass?: string
  /** The name holds more than the quality: Am6 is read as Am. */
  simpler?: true
}

const NAME = /^([A-G](?:##?|bb?)?)(.*?)(?:\/([A-G](?:##?|bb?)?))?$/

/** One way to write a suffix: M major, m minor, no brackets, b and # before a number. */
const normal = (suffix: string) =>
  suffix
    .replace(/[,/]/g, '')
    .replace(/[°○º]|^o(?=7?$)/, 'dim')
    .replace(/[øØ⍉]7?/, 'm7b5')
    .replace(/[Δ△^]7?/, 'M7')
    .replace(/major|maj|ma(?=\d|$)/gi, 'M')
    .replace(/minor|min|mi(?=\d|$)/gi, 'm')
    .replace(/^[-−–⁻]/, 'm')
    .replace(/^\+/, 'aug')
    .replace(/\+$/, '#5')
    .replace(/[-−–](?=\d)/g, 'b')
    .replace(/\+(?=\d)/g, '#')
    .replace(/^7M$/, 'M7')

const EXACT = new Map<string, QualityId>([
  ...(Object.keys(QUALITIES) as QualityId[]).map((q): [string, QualityId] => [
    normal(QUALITIES[q].symbol),
    q,
  ]),
  ['M', 'maj'],
  ['#5', 'aug'],
  ['aug5', 'aug'],
  ['M6', '6'],
  ['2', 'add9'],
  ['add2', 'add9'],
  ['4', 'sus4'],
  ['sus', 'sus4'],
])

/** Chords the app has no quality for, by the nearest one without a wrong note. */
const SIMPLER: [RegExp, QualityId][] = [
  [/sus2$/, 'sus2'],
  [/sus4?$/, 'sus4'],
  [/^69|^6add9/, '6'],
  [/^mM/, 'min'],
  [/^m1[13]/, 'm9'],
  [/^M1[13]/, 'maj9'],
  [/^7#5/, 'aug'],
  [/^7?alt$/, '7#9'],
]

/** A chord's root, quality and bass; 'none' where the band sits out; null for a name that isn't a chord it knows. */
export function readChordName(name: string): NamedChord | 'none' | null {
  const text = name
    .replace(/[\s()]+/g, '')
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#')
  if (/^[A-G]?(n\.?c\.?|none)$/i.test(text)) return 'none'
  const [, root, rest = '', bass] = NAME.exec(text) ?? []
  if (!root) return null
  const suffix = normal(rest)
  const as = (quality: QualityId, simpler?: true): NamedChord => ({
    root,
    quality,
    ...(bass && { bass }),
    ...(simpler && { simpler }),
  })
  const exact = EXACT.get(suffix)
  if (exact) return as(exact)
  // A power chord is neither major nor minor.
  if (/^5/.test(suffix)) return null
  const near = SIMPLER.find(([re]) => re.test(suffix))
  if (near) return as(near[1], true)
  // Color on top (7#11, 13b9, m6): without it, the chord under it.
  for (let s = suffix; /\d$/.test(s);) {
    s = s.replace(/(?:add)?[b#]?\d+$/, '')
    const under = EXACT.get(s)
    if (under) return as(under, true)
  }
  return null
}

const WRITTEN = /^(?:[1-7]|b[23567]|#4)$/

/** A root as a degree of the key: as it is spelled, or as the key's own when it is spelled for another (C# in Ab). */
function degreeOf(key: Key, note: string, passing = false): Degree {
  const written = degreeBetween(key.tonic, note)
  if (WRITTEN.test(written) || (passing && /^#[125]$/.test(written))) return written
  return spellFrom(key.tonic, Note.chroma(note)!, key.mode === 'major' ? 'major' : 'natural-minor').degree
}

/** The chord counted from the key, at a tick of its bar. */
export const chordOf = ({ root, quality, bass }: NamedChord, key: Key, at: number): SongChord => ({
  degree: degreeOf(key, root, QUALITIES[quality].name.includes('diminished')),
  quality,
  ...(bass && { bass: degreeOf(key, bass) }),
  at,
})
