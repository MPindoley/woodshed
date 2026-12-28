import { Interval, Note } from 'tonal'
import { QUALITIES, chordSymbol, numberLabel, type QualityId } from './chords'
import { CHROMATIC } from './ear'
import { degreeBetween, degreeToInterval } from './intervals'
import { chordsInScale } from './scales'
import type { Degree, Key } from './types'

/** A chord written relative to a key. */
export interface NumberChord {
  degree: Degree
  quality: QualityId
  /** Slash bass as a degree of the key (Nashville 1/3). */
  bass?: Degree
  /** Secondary target: Roman V/V is the 2 of the key, `of` its 5. Only the Roman label reads it. */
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
}

const tokens = (text: string) => text.split(/[\s|,]+/).filter(Boolean)

/** The app's own raised minus and real accidentals, pasted back into a chart, as the engine writes them. */
export const ascii = (text: string) => text.replace(/[⁻−–]/g, '-').replace(/♭/g, 'b').replace(/♯/g, '#')

/** Common spellings the charts don't take, each with what to write instead. */
const INSTEAD: [RegExp, string | ((token: string) => string)][] = [
  [/^[b#]?[1-7](7|9|13)sus/, (t) => `write ${/^[b#]?\d/.exec(t)![0]}sus4`],
  [/^[b#]?[1-7](-[b#]?[1-7]){2,}$/, (t) => `write ${t.replaceAll('-', ' ')}`],
  [/^(%|:|x\d+|\d+x)$/i, 'write the bars out here (the Songs page has repeats)'],
  [/^n\.?c\.?$/i, 'every bar has a chord here (the Songs page has the silent bar)'],
  [/^[A-G]/, 'use numbers, with 1 for the home chord of the key (the Songs page reads chord letters)'],
]

/** What to write instead of a token no chart reads, when it is a common one. */
export const insteadOf = (token: string) => {
  const say = INSTEAD.find(([re]) => re.test(token))?.[1]
  return typeof say === 'function' ? say(token) : say
}

const cantRead = (token: string, where: string) => {
  const instead = insteadOf(token)
  return new Error(`Can't read "${token}" (${where})${instead ? `: ${instead}` : ''}`)
}

const fail = (token: string, i: number): never => {
  throw cantRead(token, `chord ${i + 1}`)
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
  ['maj', 'maj'],
  ['min', 'min'],
  ['min7', 'm7'],
  ['min9', 'm9'],
  ['M7', 'maj7'],
  ['Δ', 'maj7'],
  ['Δ7', 'maj7'],
  ['sus', 'sus4'],
])

const NASHVILLE_RE = /^([b#]?[1-7])(.*?)(?:\/([b#]?[1-7]))?$/

function nashvilleChord(token: string): NumberChord | undefined {
  const m = NASHVILLE_RE.exec(token)
  const quality = m && SUFFIXES.get(m[2]!)
  if (!m || !quality) return undefined
  return m[3] ? { degree: m[1]!, quality, bass: m[3] } : { degree: m[1]!, quality }
}

export function parseNashville(text: string): NumberChord[] {
  return tokens(ascii(text)).map((token, i) => nashvilleChord(token) ?? fail(token, i))
}

/** A chord written as a Nashville number or a Roman numeral. */
export const numberChord = (token: string) => nashvilleChord(token) ?? romanChord(token)

/** A degree as charts write it: one sharp or flat at most, and b1 #3 b4 #7 as the note they sound. */
const chartDegree = (d: Degree) =>
  /^([1-7]|b[235-7]|#[124-6])$/.test(d) ? d : CHROMATIC[(Interval.semitones(degreeToInterval(d))! + 12) % 12]!

const LETTER_RE = /^([A-G](?:##|bb|#|b)?)(.*?)(?:\/([A-G](?:##|bb|#|b)?))?$/

/** A chord written with letters (D/F#, C#m7b5), numbered from a tonic. */
export function letterChord(token: string, tonic: string): NumberChord | undefined {
  const m = LETTER_RE.exec(token)
  const quality = m && SUFFIXES.get(m[2]!)
  if (!m || !quality) return undefined
  const degree = (note: string) => chartDegree(degreeBetween(tonic, note))
  return { degree: degree(m[1]!), quality, ...(m[3] && { bass: degree(m[3]) }) }
}

/** Bars of a chart: each number is one bar, and chords in parentheses share one bar: '1 (2- 5) 1'. */
export function parseBars(text: string): NumberChord[][] {
  const groups = ascii(text).match(/\([^()]*\)|[^\s|,()]+|[()]/g) ?? []
  return groups.map((group, i) => {
    const where = `bar ${i + 1}`
    if (group === '(' || group === ')') throw new Error(`Unmatched parenthesis (${where})`)
    const bar = group.startsWith('(') ? tokens(group.slice(1, -1)) : [group]
    if (!bar.length) throw new Error(`Empty parentheses (${where})`)
    return bar.map((token) => {
      const c = numberChord(token)
      if (!c) throw cantRead(token, where)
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
export function renumber<C extends NumberChord>(
  bars: readonly (readonly C[])[],
  fromTonic: string,
  toTonic: string,
): C[][] {
  // The old tonic as the new key spells it: F# counted from Eb is Gb, its b3.
  const from = up(toTonic, CHROMATIC[(Note.chroma(fromTonic)! - Note.chroma(toTonic)! + 12) % 12]!)
  const move = (d: Degree) => chartDegree(degreeBetween(toTonic, up(from, d)))
  return bars.map((bar) =>
    bar.map((c) => ({
      ...c,
      degree: move(c.degree),
      ...(c.bass && { bass: move(c.bass) }),
      ...(c.of && { of: move(c.of) }),
    })),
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

function romanChord(token: string): NumberChord | undefined {
  const m = ROMAN_RE.exec(token)
  if (!m) return undefined
  const [, acc = '', numeral = '', marker = '', suffix = '', ofAcc = '', ofNumeral] = m
  const quality = romanQuality(numeral === numeral.toUpperCase(), marker, suffix)
  if (!quality) return undefined
  const degree = numeralDegree(acc, numeral)
  if (!ofNumeral) return { degree, quality }
  const of = numeralDegree(ofAcc, ofNumeral)
  return { degree: degreeBetween('C', up(up('C', of), degree)), quality, of }
}

export function parseRoman(text: string): NumberChord[] {
  return tokens(text).map((token, i) => romanChord(token) ?? fail(token, i))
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

/** What each degree does in the key, by chord family, when nothing around the chord says otherwise. */
const FUNCTIONS: Record<Key['mode'], Record<string, ChordFunction>> = {
  major: {
    '1maj': 'tonic',
    '3min': 'tonic',
    '6min': 'tonic',
    '2min': 'subdominant',
    '4maj': 'subdominant',
    '5maj': 'dominant',
    '7dim': 'dominant',
    // Borrowed from the parallel minor.
    '1min': 'tonic',
    '2dim': 'subdominant',
    '4min': 'subdominant',
    b6maj: 'subdominant',
    b7maj: 'subdominant',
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
    // Borrowed from the parallel major, and the 5 of 5.
    '1maj': 'tonic',
    '4maj': 'subdominant',
    '2maj': 'dominant',
  },
}

/**
 * What a chord does with the one after it: 'home' = resolves to the 1, 'target' = the 5 of the next chord,
 * 'tritone' = a dominant 7 falling a half step, 'leading' = a diminished chord rising a half step, 'deceptive' = the
 * 5 going to a stand-in for home. 'dorian' = the home chord of a 1- 4 vamp.
 */
export type FunctionNote = 'home' | 'target' | 'tritone' | 'leading' | 'deceptive' | 'dorian'

const below = (from: string, to: string) => (Note.chroma(from)! - Note.chroma(to)! + 12) % 12

/**
 * Each chord's function, judged by where it goes: the chart loops, and a repeated chord counts as one. Always measured
 * from the key's own tonic, however the chart is numbered.
 */
export function chordFunctions(
  chords: Pick<RealizedChord, 'root' | 'quality' | 'bass'>[],
  key: Key,
): { func: ChordFunction; note?: FunctionNote }[] {
  const all = chords.map(({ root, quality, bass }) => {
    const f = QUALITIES[quality].formula
    const dom7 = f.includes('b7') && !f.includes('b3')
    return {
      root,
      bass,
      degree: degreeBetween(key.tonic, root),
      family: family(quality),
      third: f.includes('3'),
      minor: f.includes('b3'),
      dom7,
    }
  })
  const on = (degree: Degree) => all.filter((c) => c.degree === degree)
  const blues = !!on('1').length && on('1').every((c) => c.dom7) && !!on('5').length
  const vamp = (c: (typeof all)[number]) =>
    c.degree === '1' ? c.family === 'min' : c.degree === '4' && c.third
  const dorian = !!on('1').length && !!on('4').length && all.every(vamp)

  return all.map((c, i) => {
    const after = [...all.slice(i + 1), ...all.slice(0, i)]
    const next = after.find((x) => x.root !== c.root)
    /** The function, with the note only on the last of a repeated chord: that's the one that moves. */
    const as = (func: ChordFunction, note?: FunctionNote) =>
      note && next === after[0] ? { func, note } : { func }
    const down = next && below(c.root, next.root)
    const byDegree = (families: string[]) =>
      families.map((f) => FUNCTIONS[key.mode][c.degree + f]).find(Boolean) ?? 'other'
    const own = byDegree(c.third || c.minor ? [c.family] : ['min', 'dim', 'maj'])

    if (dorian && c.degree === '1') return { func: 'tonic', note: 'dorian' }
    if (next && c.family === 'dim') {
      if (down === 11 || (next.bass && below(c.root, next.bass) === 11)) return as('dominant', 'leading')
      if (down === 7 && next.third) return as('subdominant')
    }
    if (c.dom7 && !(blues && (c.degree === '1' || c.degree === '4'))) {
      if (down === 7) return as('dominant', c.degree === '5' ? 'home' : 'target')
      if (down === 1) return as('dominant', 'tritone')
    }
    if (own !== 'dominant' || !next) return as(own)
    if (down === 7) return as(own, next.degree === '1' ? 'home' : 'target')
    if (key.mode === 'minor' && c.degree === 'b7' && next.degree === '1') return as(own, 'home')
    const standIn = next.degree === 'b6' || (key.mode === 'major' && next.degree === '6' && next.minor)
    return as(own, c.degree === '5' && !c.minor && standIn ? 'deceptive' : undefined)
  })
}

// Degrees whose own chord is major, so a secondary aimed at them reads V/V, not V/v.
const MAJOR_TARGETS = new Set(['1', '4', '5', 'b3', 'b6', 'b7'])

const up = (from: string, degree: Degree) => Note.transpose(from, degreeToInterval(degree))

/** Spell number chords in a key. Realizing the same chords in another key is a transposition. */
export function realize(chords: NumberChord[], tonic: string): RealizedChord[] {
  return chords.map((c) => {
    const root = up(tonic, c.degree)
    const bass = c.bass && up(tonic, c.bass)
    const roman = c.of
      ? `${romanLabel(degreeBetween(up(tonic, c.of), root), c.quality)}/${romanLabel(c.of, MAJOR_TARGETS.has(c.of) ? 'maj' : 'min')}`
      : romanLabel(c.degree, c.quality)
    return {
      root,
      quality: c.quality,
      ...(bass && { bass }),
      symbol: chordSymbol(root, c.quality, bass),
      number: numberLabel(c.degree, c.quality) + (c.bass ? `/${c.bass}` : ''),
      // In words: after a numeral, a slash means "of".
      roman: roman + (c.bass ? `, ${c.bass} in the bass` : ''),
    }
  })
}

export function diatonicChords(key: Key, sevenths = false): RealizedChord[] {
  const qualities: QualityId[] = sevenths ? ['maj7', 'm7', '7', 'm7b5'] : ['maj', 'min', 'dim']
  const id = key.mode === 'major' ? 'major' : 'natural-minor'
  const chords = chordsInScale(key.tonic, id, qualities).map(({ degree, quality }) => ({ degree, quality }))
  return realize(chords, key.tonic)
}
