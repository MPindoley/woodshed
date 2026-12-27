import { describe, expect, it } from 'vitest'
import { QUALITIES, numberLabel, type QualityId } from './chords'
import {
  chordFunctions,
  diatonicChords,
  formatBars,
  parseBars,
  parseNashville,
  parseRoman,
  realize,
  renumber,
} from './numbers'
import type { Key } from './types'

const nashville = (text: string, tonic: string) => realize(parseNashville(text), tonic).map((c) => c.symbol)
const roman = (text: string, tonic: string) => realize(parseRoman(text), tonic).map((c) => c.symbol)

describe('Nashville numbers', () => {
  it('parses 1 5 6- 4', () => {
    expect(parseNashville('1 5 6- 4')).toEqual([
      { degree: '1', quality: 'maj' },
      { degree: '5', quality: 'maj' },
      { degree: '6', quality: 'min' },
      { degree: '4', quality: 'maj' },
    ])
  })

  it.each([
    ['1 5 6- 4', 'G', 'G D Em C'],
    ['1 4 5', 'F', 'F Bb C'],
    ['4maj7 3-7 2-7 1maj7', 'C', 'Fmaj7 Em7 Dm7 Cmaj7'],
    ['4maj7 3-7 2-7 1maj7', 'Db', 'Gbmaj7 Fm7 Ebm7 Dbmaj7'],
    ['1/3', 'G', 'G/B'],
    ['5/7', 'C', 'G/B'],
    ['4/1', 'D', 'G/D'],
    ['b7', 'C', 'Bb'],
    ['4-', 'C', 'Fm'],
    ['b6', 'C', 'Ab'],
    ['1 b7 4', 'D', 'D C G'],
    ['2- 5 1', 'Bb', 'Cm F Bb'],
    ['1 6- 2- 5', 'E', 'E C#m F#m B'],
    ['6- 4 1 5', 'A', 'F#m D A E'],
    ['57', 'G', 'D7'],
    ['7°', 'C', 'Bdim'],
    ['7ø', 'C', 'Bm7b5'],
    ['6-7', 'C', 'Am7'],
    ['2', 'C', 'D'],
    ['5sus4 5', 'E', 'Bsus4 B'],
    ['1 | 5 | 6m | 4', 'G', 'G D Em C'],
    ['17 47 17 17 47 47 17 17 57 47 17 57', 'A', 'A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7'],
  ])('%s in %s → %s', (text, tonic, expected) => {
    expect(nashville(text, tonic).join(' ')).toBe(expected)
  })

  it('transposes by realizing in another key, spelled for that key', () => {
    const parsed = parseNashville('1 5 6- 4')
    expect(realize(parsed, 'Eb').map((c) => c.symbol)).toEqual(['Eb', 'Bb', 'Cm', 'Ab'])
    expect(realize(parsed, 'F#').map((c) => c.symbol)).toEqual(['F#', 'C#', 'D#m', 'B'])
  })

  it('returns nothing for empty input', () => {
    expect(parseNashville('   ')).toEqual([])
  })

  it.each(['8', '1 5x', '0', 'b'])('rejects %s with the chord position', (text) => {
    expect(() => parseNashville(text)).toThrow(/chord \d/)
  })

  it('round-trips every quality through numberLabel', () => {
    for (const quality of Object.keys(QUALITIES) as QualityId[]) {
      for (const degree of ['1', 'b3', '4', '#4', '5', 'b7']) {
        expect(parseNashville(numberLabel(degree, quality))).toEqual([{ degree, quality }])
      }
    }
  })
})

describe('Roman numerals', () => {
  it.each([
    ['I V vi IV', 'G', 'G D Em C'],
    ['ii V I', 'Eb', 'Fm Bb Eb'],
    ['ii7 V7 Imaj7', 'F', 'Gm7 C7 Fmaj7'],
    ['V/V', 'C', 'D'],
    ['V7/ii', 'C', 'A7'],
    ['bVII', 'C', 'Bb'],
    ['iv', 'C', 'Fm'],
    ['bVI bVII I', 'D', 'Bb C D'],
    ['vii°', 'C', 'Bdim'],
    ['iiø7', 'C', 'Dm7b5'],
    ['vii°7', 'C', 'Bdim7'],
  ])('%s in %s → %s', (text, tonic, expected) => {
    expect(roman(text, tonic).join(' ')).toBe(expected)
  })

  it.each(['VIII', 'vmaj7', 'X'])('rejects %s', (text) => {
    expect(() => parseRoman(text)).toThrow(/chord 1/)
  })

  it('labels a secondary dominant in both systems', () => {
    const [c] = realize(parseRoman('V7/V'), 'C')
    expect(c).toMatchObject({ symbol: 'D7', number: '27', roman: 'V7/V' })
  })

  it('writes a slash bass in words, as a numeral slash means "of"', () => {
    const label = (text: string) => realize(parseNashville(text), 'G').map((c) => [c.number, c.roman])
    expect(label('1/3 57/7 4/b7')).toEqual([
      ['1/3', 'I, 3 in the bass'],
      ['57/7', 'V7, 7 in the bass'],
      ['4/b7', 'IV, b7 in the bass'],
    ])
  })

  it('writes a secondary aimed at a minor chord in lower case', () => {
    expect(realize(parseRoman('V7/ii'), 'C')[0]).toMatchObject({ symbol: 'A7', roman: 'V7/ii' })
  })
})

describe('diatonicChords', () => {
  const pick = (key: Key, sevenths = false) => {
    const chords = diatonicChords(key, sevenths)
    return {
      symbols: chords.map((c) => c.symbol).join(' '),
      numbers: chords.map((c) => c.number).join(' '),
      roman: chords.map((c) => c.roman).join(' '),
      func: chords.map((c) => chordFunctions([c], key)[0]!.func[0]).join(''),
    }
  }

  it('F major spells Bb, not A#', () => {
    expect(pick({ tonic: 'F', mode: 'major' })).toEqual({
      symbols: 'F Gm Am Bb C Dm Edim',
      numbers: '1 2- 3- 4 5 6- 7°',
      roman: 'I ii iii IV V vi vii°',
      func: 'tstsdtd',
    })
  })

  it('D major has F# and C#', () => {
    expect(pick({ tonic: 'D', mode: 'major' }).symbols).toBe('D Em F#m G A Bm C#dim')
  })

  it('C major sevenths', () => {
    expect(pick({ tonic: 'C', mode: 'major' }, true)).toMatchObject({
      symbols: 'Cmaj7 Dm7 Em7 Fmaj7 G7 Am7 Bm7b5',
      numbers: '1maj7 2-7 3-7 4maj7 57 6-7 7ø',
      roman: 'Imaj7 ii7 iii7 IVmaj7 V7 vi7 viiø7',
    })
  })

  it('A minor numbered from the minor tonic', () => {
    expect(pick({ tonic: 'A', mode: 'minor' })).toEqual({
      symbols: 'Am Bdim C Dm Em F G',
      numbers: '1- 2° b3 4- 5- b6 b7',
      roman: 'i ii° bIII iv v bVI bVII',
      func: 'tstsdsd',
    })
  })
})

describe('chord function', () => {
  const C: Key = { tonic: 'C', mode: 'major' }
  const Am: Key = { tonic: 'A', mode: 'minor' }
  /** T S D, or · outside the key, then how the chord leads on: '27:D target'. */
  const read = (text: string, key: Key = C, from = key.tonic) => {
    const chords = realize(parseBars(text).flat(), from)
    const letter = { tonic: 'T', subdominant: 'S', dominant: 'D', other: '·' }
    return chordFunctions(chords, key).map((f) => letter[f.func] + (f.note ? ` ${f.note}` : ''))
  }

  // Hand-written reference: the chart in C major, then each chord's function and what it does (charts loop).
  const table: [string, string[]][] = [
    // Secondary dominants: judged by the chord a 5th down.
    ['1 27 57 1', ['T', 'D target', 'D home', 'T']],
    ['1 2 5 1', ['T', 'D target', 'D home', 'T']],
    ['1 37 6- 17 4 27 57 1', ['T', 'D target', 'T', 'D target', 'S', 'D target', 'D home', 'T']],
    ['17 47', ['D target', 'S']],
    ['1 17 17 4', ['T', 'D', 'D target', 'S']],
    ['1 47 b7 4', ['T', 'D target', 'S', 'S']],
    ['1 27 4 1', ['T', 'D', 'S', 'T']], // 27 without its 5: still a dominant, no arrow
    ['1 37 1 5', ['T', 'D', 'T', 'D home']], // 37 to 1 resolves nowhere
    // A blues: its 17 is home and its 47 the subdominant.
    ['17 47 17 57 47 17', ['T', 'S', 'T', 'D', 'S', 'T']],
    ['17 47 57', ['T', 'S', 'D home']],
    // Tritone substitutes: a half step above the chord they go to.
    ['2-7 b27 1maj7', ['S', 'D tritone', 'T']],
    ['1 b67 57 1', ['T', 'D tritone', 'D home', 'T']],
    // The deceptive cadence.
    ['4 5 6- 1', ['S', 'D deceptive', 'T', 'T']],
    ['4 5 b6 1', ['S', 'D deceptive', 'S', 'T']],
    // No 3rd: the degree decides.
    ['2sus4 5sus4 5 1', ['S', 'D', 'D home', 'T']],
    ['1sus4 1 4sus2 6sus4', ['T', 'T', 'S', 'T']],
    ['211 511 1', ['D target', 'D home', 'T']], // an 11 has the flat 7th: 5 of the next chord, suspended
    // Leading-tone (passing) diminished chords, a half step under the next root or bass.
    ['1 #1° 2-7 57', ['T', 'D leading', 'S', 'D home']],
    ['1 4 #4°7 1/5 57', ['T', 'S', 'D leading', 'T', 'D home']],
    ['1 7° 1 4', ['T', 'D leading', 'T', 'S']],
    ['1 #1° 4 5', ['T', '·', 'S', 'D home']], // #1° that doesn't rise
    // Minor 2-5-1s, in the parallel minor and on the way to 6-.
    ['2ø 57 1-', ['S', 'D home', 'T']],
    ['7ø 37 6-', ['S', 'D target', 'T']],
    // A Dorian vamp: 1- is home.
    ['1-7 1-7 47 47', ['T dorian', 'T dorian', 'S', 'S']],
    // Borrowed chords, and one that belongs nowhere.
    ['4- b6 b7 b2', ['S', 'S', 'S', '·']],
  ]
  it.each(table)('%s in C', (text, expected) => {
    expect(read(text)).toEqual(expected)
  })

  // [chart from the minor tonic, the same chart from the relative major, functions from A minor]
  const minor: [string, string, string[]][] = [
    ['1- b6 b3 b7', '6- 4 1 5', ['T', 'S', 'T', 'D home']],
    ['1- 2° b3 4- 5- b6 b7', '6- 7° 1 2- 3- 4 5', ['T', 'D leading', 'T', 'S', 'D', 'S', 'D home']],
    ['2ø 57 1-7', '7ø 37 6-7', ['S', 'D home', 'T']],
    ['1-7 4-7 b67 57', '6-7 2-7 47 37', ['T', 'S', 'D tritone', 'D home']],
    ['1-7 1-7 47 47', '6-7 6-7 27 27', ['T dorian', 'T dorian', 'S', 'S']],
    ['1- 57 b6 b7', '6- 37 4 5', ['T', 'D deceptive', 'S', 'D home']],
    ['1- 17 4- 5', '6- 67 2- 3', ['T', 'D target', 'S', 'D home']],
    ['1- 27 5 1', '6- 77 3 6', ['T', 'D target', 'D home', 'T']],
  ]
  it.each(minor)('%s in A minor, the same when numbered %s', (tonic, relative, expected) => {
    expect(read(tonic, Am)).toEqual(expected)
    expect(read(relative, Am, 'C')).toEqual(expected)
  })

  it('judges a chord on its own by its place in the key', () => {
    const alone = (text: string, key = C) =>
      realize(parseNashville(text), 'C').map((c) => chordFunctions([c], key)[0]!)
    expect(
      alone('17 47 57 2 3 67 7 1- 2ø')
        .map((f) => f.func[0])
        .join(''),
    ).toBe('tsdddddts')
    expect(alone('57 7° 5').every((f) => !f.note)).toBe(true)
    expect(
      alone('3- 7° 6-', Am)
        .map((f) => f.func[0])
        .join(''),
    ).toBe('dst')
  })
})

describe('chart bars', () => {
  it('reads one bar per number and shares a bar inside parentheses', () => {
    expect(parseBars('1 (2- 5) 1')).toEqual([
      [{ degree: '1', quality: 'maj' }],
      [
        { degree: '2', quality: 'min' },
        { degree: '5', quality: 'maj' },
      ],
      [{ degree: '1', quality: 'maj' }],
    ])
    expect(parseBars('  ')).toEqual([])
  })

  it('names the bar it cannot read', () => {
    expect(() => parseBars('1 5 (6- x) 4')).toThrow('bar 3')
    expect(() => parseBars('1 (5 4')).toThrow(/parenthesis.*bar 2/)
    expect(() => parseBars('1 () 4')).toThrow('bar 2')
  })

  it('reads the common spellings of a chord, and the app’s own signs pasted back', () => {
    const bars = parseBars('6min 2min7 4sus 1M7 1Δ 1Δ7 1maj 6⁻ 6− ♭7 ♯4° 4maj7')
    expect(formatBars(bars)).toBe('6- 2-7 4sus4 1maj7 1maj7 1maj7 1 6- 6- b7 #4° 4maj7')
  })

  // [typed, what the message says to write instead]
  it.each([
    ['1 57sus4', 'write 5sus4'],
    ['1 4 57sus 1', 'write 5sus4'],
    ['1-5-6-4', 'write 1 5 6 4'],
    ['1 4 x2', 'write the bars out'],
    ['1 %', 'write the bars out'],
    ['1 N.C.', 'silent bar'],
    ['1 NC', 'silent bar'],
    ['C G Am F', 'use numbers'],
    ['1 5 F#m 4', 'use numbers'],
  ])('%s: the message says "%s"', (text, says) => {
    expect(() => parseBars(text)).toThrow(says)
  })

  it('writes bars back the way they were typed', () => {
    for (const text of ['1 5 6- 4', '17 47 (17 57)', '1/3 4maj7 2-7 57', 'b6 b7 1'])
      expect(formatBars(parseBars(text))).toBe(text)
  })

  // [typed, symbols in G, the same bars in numbers, shown in Roman numerals]
  it.each([
    ['1 V/V 5 1', 'G A D G', '1 2 5 1', 'I V/V V I'],
    ['1 V7/ii (2- 57) 1', 'G E7 Am D7 G', '1 67 (2- 57) 1', 'I V7/ii ii V7 I'],
    ['1 vii°7/V 5', 'G C#dim7 D', '1 #4°7 5', 'I vii°7/V V'],
    ['1 V7/bVII b7 4', 'G C7 F C', '1 47 b7 4', 'I V7/bVII bVII IV'],
    ['I V vi IV', 'G D Em C', '1 5 6- 4', 'I V vi IV'],
  ])('reads Roman numerals, secondary dominants too: %s', (text, symbols, numbers, romans) => {
    const bars = parseBars(text)
    const chords = realize(bars.flat(), 'G')
    expect(chords.map((c) => c.symbol).join(' ')).toBe(symbols)
    expect(formatBars(bars)).toBe(numbers)
    expect(chords.map((c) => c.roman).join(' ')).toBe(romans)
  })

  it('keeps a secondary dominant on its chord when the numbers move to the minor tonic', () => {
    const bars = parseBars('vi V7/vi vi') // Am E7 Am
    expect(formatBars(renumber(bars, 'C', 'A'))).toBe('1- 57 1-')
  })

  it('renumbers a minor-key progression between the relative major and the minor tonic', () => {
    const minor = renumber(parseBars('6- 4 1 5'), 'C', 'A')
    expect(formatBars(minor)).toBe('1- b6 b3 b7')
    expect(formatBars(renumber(minor, 'A', 'C'))).toBe('6- 4 1 5')
    expect(formatBars(renumber(parseBars('(6- 4/6) 57'), 'C', 'A'))).toBe('(1- b6/1) b77')
  })
})
