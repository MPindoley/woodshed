import { Note } from 'tonal'
import { QUALITIES, chordSymbol, numberLabel, type QualityId } from './chords'
import { degreeBetween, degreeToInterval } from './intervals'
import { chordsInScale } from './scales'
import type { Degree, Key } from './types'

/** A chord written relative to a key. */
export interface NumberChord {
  degree: Degree
  quality: QualityId
  /** Slash bass as a degree of the key (Nashville 1/3). */
  bass?: Degree
  /** Secondary target (Roman V/V): the root is `degree` above this degree of the key. */
  of?: Degree
}

export type ChordFunction = 'tonic' | 'subdominant' | 'dominant' | 'other'

export interface RealizedChord {
  root: string
  quality: QualityId
  bass?: string
  symbol: string
  number: string
  roman: string
  func: ChordFunction
}

const tokens = (text: string) => text.split(/[\s|,]+/).filter(Boolean)

const fail = (token: string, i: number): never => {
  throw new Error(`Can't read "${token}" (chord ${i + 1})`)
}

// Suffix → quality, from both the Nashville and the letter-symbol spellings, plus common aliases.
const SUFFIXES = new Map<string, QualityId>([
  ...(Object.keys(QUALITIES) as QualityId[]).flatMap((id): [string, QualityId][] => [
    [QUALITIES[id].symbol, id],
    [QUALITIES[id].number, id],
  ]),
  ['-7b5', 'm7b5'],
  ['ø7', 'm7b5'],
  ['o', 'dim'],
  ['o7', 'dim7'],
])

const NASHVILLE_RE = /^([b#]?[1-7])(.*?)(?:\/([b#]?[1-7]))?$/

function nashvilleChord(token: string): NumberChord | undefined {
  const m = NASHVILLE_RE.exec(token)
  const quality = m && SUFFIXES.get(m[2]!)
  if (!m || !quality) return undefined
  return m[3] ? { degree: m[1]!, quality, bass: m[3] } : { degree: m[1]!, quality }
}

export function parseNashville(text: string): NumberChord[] {
  return tokens(text).map((token, i) => nashvilleChord(token) ?? fail(token, i))
}

/** Bars of a chart: each number is one bar, and chords in parentheses share one bar: '1 (2- 5) 1'. */
export function parseBars(text: string): NumberChord[][] {
  const groups = text.match(/\([^()]*\)|[^\s|,()]+|[()]/g) ?? []
  return groups.map((group, i) => {
    const where = `(bar ${i + 1})`
    if (group === '(' || group === ')') throw new Error(`Unmatched parenthesis ${where}`)
    const bar = group.startsWith('(') ? tokens(group.slice(1, -1)) : [group]
    if (!bar.length) throw new Error(`Empty parentheses ${where}`)
    return bar.map((token) => {
      const c = nashvilleChord(token)
      if (!c) throw new Error(`Can't read "${token}" ${where}`)
      return c
    })
  })
}

/** Bars back to chart text: split bars in parentheses. */
export function formatBars(bars: NumberChord[][]): string {
  return bars
    .map((bar) => {
      const chords = bar.map((c) => numberLabel(c.degree, c.quality) + (c.bass ? `/${c.bass}` : ''))
      return bar.length > 1 ? `(${chords.join(' ')})` : chords[0]
    })
    .join(' ')
}

/** The same chords numbered from another tonic: 6- 4 1 5 from C is 1- b6 b3 b7 from A. */
export function renumber(bars: NumberChord[][], fromTonic: string, toTonic: string): NumberChord[][] {
  const move = (d: Degree) => degreeBetween(toTonic, up(fromTonic, d))
  return bars.map((bar) =>
    bar.map((c) => ({ ...c, degree: move(c.degree), ...(c.bass && { bass: move(c.bass) }) })),
  )
}

const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']
const NUMERAL = '(VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i)'
const ROMAN_RE = new RegExp(`^([b#]?)${NUMERAL}([°oø+]?)(.*?)(?:/([b#]?)${NUMERAL})?$`)

const numeralDegree = (acc: string, numeral: string) => acc + (NUMERALS.indexOf(numeral.toUpperCase()) + 1)

const family = (q: QualityId) => {
  const f = QUALITIES[q].formula
  return f.includes('b3') ? (f.includes('b5') ? 'dim' : 'min') : 'maj'
}

function romanQuality(upper: boolean, marker: string, suffix: string): QualityId | undefined {
  if (marker === '°' || marker === 'o') return { '': 'dim', '7': 'dim7' }[suffix] as QualityId | undefined
  if (marker === 'ø') return suffix === '' || suffix === '7' ? 'm7b5' : undefined
  if (marker === '+') return suffix === '' ? 'aug' : undefined
  if (!upper) return { '': 'min', '7': 'm7', '9': 'm9', '7b5': 'm7b5' }[suffix] as QualityId | undefined
  const q = SUFFIXES.get(suffix)
  return q && family(q) === 'maj' ? q : undefined
}

export function parseRoman(text: string): NumberChord[] {
  return tokens(text).map((token, i) => {
    const m = ROMAN_RE.exec(token)
    if (!m) return fail(token, i)
    const [, acc = '', numeral = '', marker = '', suffix = '', ofAcc = '', ofNumeral] = m
    const quality = romanQuality(numeral === numeral.toUpperCase(), marker, suffix)
    if (!quality) return fail(token, i)
    const degree = numeralDegree(acc, numeral)
    return ofNumeral ? { degree, quality, of: numeralDegree(ofAcc, ofNumeral) } : { degree, quality }
  })
}

const ROMAN_SUFFIX: Partial<Record<QualityId, string>> = {
  maj: '',
  min: '',
  dim: '°',
  aug: '+',
  m7: '7',
  m9: '9',
  m7b5: 'ø7',
  dim7: '°7',
}

export function romanLabel(degree: Degree, quality: QualityId): string {
  const [, acc = '', num = '1'] = /^([b#]*)(\d)$/.exec(degree) ?? []
  const numeral = NUMERALS[Number(num) - 1]!
  return (
    acc +
    (family(quality) === 'maj' ? numeral : numeral.toLowerCase()) +
    (ROMAN_SUFFIX[quality] ?? QUALITIES[quality].symbol)
  )
}

const FUNCTIONS: Record<Key['mode'], Record<string, ChordFunction>> = {
  major: {
    '1maj': 'tonic',
    '3min': 'tonic',
    '6min': 'tonic',
    '2min': 'subdominant',
    '4maj': 'subdominant',
    '4min': 'subdominant',
    b6maj: 'subdominant',
    b7maj: 'subdominant',
    '5maj': 'dominant',
    '7dim': 'dominant',
    // Major chords on 2, 3, 6, 7 are secondary dominants.
    '2maj': 'dominant',
    '3maj': 'dominant',
    '6maj': 'dominant',
    '7maj': 'dominant',
  },
  minor: {
    '1min': 'tonic',
    b3maj: 'tonic',
    '2dim': 'subdominant',
    '4min': 'subdominant',
    b6maj: 'subdominant',
    '5maj': 'dominant',
    '5min': 'dominant',
    b7maj: 'dominant',
    '7dim': 'dominant',
  },
}

export function chordFunction(
  degree: Degree,
  quality: QualityId,
  mode: Key['mode'] = 'major',
): ChordFunction {
  return FUNCTIONS[mode][degree + family(quality)] ?? 'other'
}

// Degrees whose own chord is major, so a secondary aimed at them reads V/V, not V/v.
const MAJOR_TARGETS = new Set(['1', '4', '5', 'b3', 'b6', 'b7'])

const up = (from: string, degree: Degree) => Note.transpose(from, degreeToInterval(degree))

/** Spell number chords in a key. Realizing the same chords in another key is a transposition. */
export function realize(chords: NumberChord[], tonic: string, mode: Key['mode'] = 'major'): RealizedChord[] {
  return chords.map((c) => {
    const root = up(c.of ? up(tonic, c.of) : tonic, c.degree)
    const bass = c.bass && up(tonic, c.bass)
    const rootDegree = c.of ? degreeBetween(tonic, root) : c.degree
    const slash = c.bass ? `/${c.bass}` : ''
    const target = c.of ? `/${romanLabel(c.of, MAJOR_TARGETS.has(c.of) ? 'maj' : 'min')}` : ''
    return {
      root,
      quality: c.quality,
      ...(bass && { bass }),
      symbol: chordSymbol(root, c.quality, bass),
      number: numberLabel(rootDegree, c.quality) + slash,
      roman: romanLabel(c.degree, c.quality) + target + slash,
      func: c.of ? 'dominant' : chordFunction(c.degree, c.quality, mode),
    }
  })
}

export function diatonicChords(key: Key, sevenths = false): RealizedChord[] {
  const qualities: QualityId[] = sevenths ? ['maj7', 'm7', '7', 'm7b5'] : ['maj', 'min', 'dim']
  const id = key.mode === 'major' ? 'major' : 'natural-minor'
  const chords = chordsInScale(key.tonic, id, qualities).map(({ degree, quality }) => ({ degree, quality }))
  return realize(chords, key.tonic, key.mode)
}
