// Chord names as players and files write them ("Am7/G", "F#ø", "C△7", "E7(#9)"), read into the app's own qualities.
import { QUALITIES, type QualityId } from './chords'

/** What stands after a chord's root. `simpler`: it says more than the quality, as in Am6, read as Am. */
export interface Suffix {
  quality: QualityId
  simpler?: true
}

export interface NamedChord extends Suffix {
  root: string
  bass?: string
}

const NAME = /^([A-G](?:##?|bb?)?)(.*?)(?:\/([A-G](?:##?|bb?)?))?$/

/** One way to write a suffix: M major, m minor, no brackets, b and # before a number. */
const normal = (suffix: string) =>
  suffix
    .replace(/[()]/g, '')
    .replace(/[,/](?=.)/g, '')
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
    .replace(/^7M/, 'M7')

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
  // The color in brackets: D7(9), Am7(9), C7M(9), D7(9,13).
  ['79', '9'],
  ['713', '13'],
  ['7913', '13'],
  ['m79', 'm9'],
  ['M79', 'maj9'],
])

/** Chords the app has no quality for, by the nearest one, without a wrong note where there is one. */
const SIMPLER: [RegExp, QualityId][] = [
  [/sus2$/, 'sus2'],
  [/sus4?$|^74$/, 'sus4'],
  [/^69|^6add9/, '6'],
  [/^mM/, 'min'],
  [/^m1[13]/, 'm9'],
  [/^M1[13]/, 'maj9'],
  [/^M?(7|9|13)#5/, 'aug'],
  [/^7?alt$/, '7#9'],
]

/** The quality a suffix says, or the nearest simpler one; undefined for one that says none. */
export function readSuffix(text: string): Suffix | undefined {
  const suffix = normal(text)
  const exact = EXACT.get(suffix)
  if (exact) return { quality: exact }
  // A power chord is neither major nor minor.
  if (/^5/.test(suffix)) return undefined
  const near = SIMPLER.find(([re]) => re.test(suffix))
  if (near) return { quality: near[1], simpler: true }
  // Color on top (7#11, 13b9, m6): without it, one number at a time, the chord under it.
  for (let s = suffix; /\d$/.test(s);) {
    s = s.replace(/(?:add)?[b#]?(?:1[13]|\d)$/, '')
    const under = EXACT.get(s)
    if (under) return { quality: under, simpler: true }
  }
  return undefined
}

/** A chord's root, quality and bass; 'none' where the band sits out; null for a name that isn't a chord it knows. */
export function readChordName(name: string): NamedChord | 'none' | null {
  const text = name
    .replace(/[\s()]+/g, '')
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#')
  if (/^[A-G]?(n\.?c\.?|none)$/i.test(text)) return 'none'
  const [, root, rest = '', bass] = NAME.exec(text) ?? []
  const suffix = root && readSuffix(rest)
  return suffix ? { root: root!, ...suffix, ...(bass && { bass }) } : null
}
