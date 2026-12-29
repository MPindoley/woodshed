import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { QUALITIES, type QualityId } from './chords'
import { midiAt, TUNINGS } from './fretboard'
import { spellFrom } from './licks'
import { formatBars, parseBars, realize } from './numbers'
import { MAJOR_KEYS, relativeMinor } from './scales'
import { barTicks, playOrder, QUARTER, sectionsOf, type Song, type SongBar } from './song'
import { ChartError, formatSongChart, parseSongChart, recount, renumberBars, transpose } from './song-chart'
import { SONG } from './song.fixture'
import type { Key } from './types'

const C: Key = { tonic: 'C', mode: 'major' }
const G: Key = { tonic: 'G', mode: 'major' }
const parse = (text: string, key = C, time?: SongBar['time']) => parseSongChart(text, key, time)
/** The chords of each bar as `degree+quality@quarters`, a push `>`, a diamond `<`, N.C. `-`. */
const short = (bars: SongBar[]) =>
  bars.map((b) =>
    b.silent
      ? '-'
      : b.chords
          .map(
            (c) =>
              (c.hit === 'push' ? '>' : c.hit === 'hold' ? '<' : '') +
              c.degree +
              QUALITIES[c.quality].number +
              (c.bass ? `/${c.bass}` : '') +
              (c.at ? `@${c.at / QUARTER}` : ''),
          )
          .join(' '),
  )
/** The numbers in the order they are played. */
const played = (text: string) => {
  const bars = parse(text)
  return playOrder(bars)
    .map((i) => short([bars[i]!])[0])
    .join(' ')
}
const symbols = (text: string, key: Key) =>
  realize(
    parse(text, key).flatMap((b) => [...b.chords]),
    key.tonic,
  ).map((c) => c.symbol)
const error = (text: string, key = C) => {
  try {
    parse(text, key)
  } catch (e) {
    expect(e).toBeInstanceOf(ChartError)
    return e as ChartError
  }
  throw new Error(`"${text}" read`)
}

describe('parseSongChart: bars and chords', () => {
  it('makes a bar of each chord, in the given meter', () => {
    expect(parse('1 4 | 5, 6-')).toEqual([
      { time: [4, 4], chords: [{ degree: '1', quality: 'maj', at: 0 }] },
      { time: [4, 4], chords: [{ degree: '4', quality: 'maj', at: 0 }] },
      { time: [4, 4], chords: [{ degree: '5', quality: 'maj', at: 0 }] },
      { time: [4, 4], chords: [{ degree: '6', quality: 'min', at: 0 }] },
    ])
    expect(parse('1', C, [3, 4])[0]!.time).toEqual([3, 4])
  })

  it('takes the first chord as the lone chord even beside a repeat sign', () => {
    expect(played('|:1 4 5 1:|')).toBe('1 4 5 1 1 4 5 1')
  })

  it.each<[string, SongBar['time'], string]>([
    ['(2- 5)', [4, 4], '2- 5@2'],
    ['(1 4 5)', [4, 4], '1 4@2 5@3'],
    ['(1 4 5 1)', [4, 4], '1 4@1 5@2 1@3'],
    ['(1 4 5 1 4)', [4, 4], '1 4@1 5@2 1@2.5 4@3.5'],
    ['(1 5)', [3, 4], '1 5@2'],
    ['(1 5)', [6, 8], '1 5@1.5'],
    ['(1 4 5)', [6, 8], '1 4@1 5@2'],
    ['(1 4 5)', [12, 8], '1 4@3 5@4.5'],
    ['(1 5)', [7, 8], '1 5@2'],
  ])('%s in %j changes on the beat: %s', (text, time, expected) => {
    expect(short(parse(text, C, time))).toEqual([expected])
  })

  it('reads every quality as a number and as a letter chord', () => {
    for (const q of Object.keys(QUALITIES) as QualityId[]) {
      const chord = { quality: q, at: 0 }
      expect(parse(`b3${QUALITIES[q].number}`)[0]!.chords).toEqual([{ degree: 'b3', ...chord }])
      expect(parse(`Eb${QUALITIES[q].symbol}`)[0]!.chords).toEqual([{ degree: 'b3', ...chord }])
    }
  })

  it.each<[string, Key, string]>([
    ['G D/F# Em7 C', G, '1 5/7 6-7 4'],
    ['Bb F Gm Eb', { tonic: 'Bb', mode: 'major' }, '1 5 6- 4'],
    ['C#m7b5 F#7 Bm', { tonic: 'B', mode: 'minor' }, '2ø 57 1-'],
    ['Am F C G', { tonic: 'A', mode: 'minor' }, '1- b6 b3 b7'],
    ['E7/G# Am C#dim7 Dm', C, '37/#5 6- #1°7 2-'],
    // Written in sharps in a flat key, or the other way: the key's own names win.
    ['C# Bbm F#', { tonic: 'Db', mode: 'major' }, '1 6- 4'],
    ['Gb Db Ebm Cb', { tonic: 'F#', mode: 'major' }, '1 5 6- 4'],
    ['CM7 FΔ GM7 A-7 Dmin7 Bø Bo Csus', C, '1maj7 4maj7 5maj7 6-7 2-7 7ø 7° 1sus4'],
  ])('reads letters: %s', (text, key, expected) => {
    expect(short(parse(text, key)).join(' ')).toBe(expected)
  })

  it('takes a bracketed alteration as part of its chord', () => {
    expect(short(parse('Bm7(b5) E7(♯9) 1(4 5)')).join(' ')).toBe('7ø 37#9 1 4 5@2')
  })

  it('spells letter chords back as they were typed', () => {
    const typed = 'G D/F# Em7 C#m7b5 Bb Cm/Eb A7'
    expect(symbols(typed, G).join(' ')).toBe(typed)
  })

  it('reads Roman numerals, a secondary dominant too', () => {
    expect(short(parse('I vi ii7 V7')).join(' ')).toBe('1 6- 2-7 57')
    expect(parse('V7/V')[0]!.chords).toEqual([{ degree: '2', quality: '7', of: '5', at: 0 }])
  })

  it('reads pasted accidentals and raised minuses', () => {
    expect(short(parse('♭7 6⁻ 2−7 ♯4° B♭ F♯m')).join(' ')).toBe('b7 6- 2-7 #4° b7 #4-')
  })

  it('reads everything the Harmony Lab reads', () => {
    const text = '17 | (2-7 57), 1maj7/3 bVII #4ø'
    expect(formatBars(parse(text).map((b) => b.chords.map((c) => c)))).toBe(formatBars(parseBars(text)))
  })
})

describe('parseSongChart: silence, the bar before, pushes and diamonds', () => {
  it('% plays the bar before again, whole', () => {
    expect(short(parse('1 % (2- >5) %'))).toEqual(['1', '1', '2- >5@2', '2- >5@2'])
    expect(short(parse('1 N.C. %'))).toEqual(['1', '-', '-'])
  })

  it('% never copies a section, a repeat or an ending', () => {
    const [, second] = parse('[Verse] |: 1 % :|')
    expect(second).toEqual({ time: [4, 4], chords: [{ degree: '1', quality: 'maj', at: 0 }], close: 2 })
  })

  it.each(['N.C.', 'n.c.', 'NC', 'nc', 'N.C'])('%s is a silent bar', (nc) => {
    expect(parse(`1 ${nc}`)[1]).toEqual({ time: [4, 4], chords: [], silent: true })
  })

  it('>4 is a push and <4> a diamond, in a split bar too', () => {
    expect(short(parse('>4 <4> (1 >4) (<1/3> 5) <Em7>', C))).toEqual([
      '>4',
      '<4',
      '1 >4@2',
      '<1/3 5@2',
      '<3-7',
    ])
  })
})

describe('parseSongChart: sections, repeats and endings', () => {
  it('names a section on its own line or before its bars', () => {
    const bars = parse('1\n[Verse – soft]\n1 4\n[Chorus] 5 1')
    expect(sectionsOf(bars)).toEqual([
      { name: 'Start', from: 0, to: 1 },
      { name: 'Verse – soft', from: 1, to: 3 },
      { name: 'Chorus', from: 3, to: 5 },
    ])
  })

  it.each([
    ['|: 1 4 :| 5', '1 4 1 4 5'],
    ['|: 1 4 :| x3 5', '1 4 1 4 1 4 5'],
    ['|: 1 :|x3', '1 1 1'],
    ['|: 1 :| ×3', '1 1 1'],
    ['|: 1 :| 3x', '1 1 1'],
    ['||: 1 :|| 5 ||', '1 1 5'],
    ['1 4 :| 5', '1 4 1 4 5'],
    ['|: 1 :| 4 5 :|', '1 1 4 5 4 5'],
    ['|: 1 :|: 4 :|', '1 1 4 4'],
    ['|: 1 4 1: 5 :| 2: 1', '1 4 5 1 4 1'],
    ['|: 1 | 1,2: 5 :| 3: 4', '1 5 1 5 1 4'],
    ['|: 1 1: 5 :| 2: 4 :| 3: 6-', '1 5 1 4 1 6-'],
    ['|: 1 1: 5 :| 2: 4 :| 6-', '1 5 1 4 6-'],
    ['1 1: 5 :| 2: 4', '1 5 1 4'],
    ['|: 1\n1: 5 5 :|\n2: 4 4\n6- 6-', '1 5 5 1 4 4 6- 6-'],
  ])('%s plays %s', (text, expected) => {
    expect(played(text)).toBe(expected)
  })

  it('runs an ending over its line only to a :| that another ending follows', () => {
    expect(played('|: 1\n1: 5\n5 :|\n2: 4\n6-')).toBe('1 5 5 1 4 6-')
    // The last ending stops at the end of its line; what comes next is its own music.
    expect(played('|: 1\n1: 5 :|\n2: 4\n6- 2-\n:|')).toBe('1 5 1 4 6- 2- 6- 2-')
  })

  it('takes an ending whose bars start on the next line', () => {
    expect(played('|: 1\n1:\n5 :|\n2:\n4\n6-')).toBe('1 5 1 4 6-')
  })

  it('ends the last ending at a section or a repeat', () => {
    const bars = parse('|: 1 1: 5 :| 2: 4 [Chorus] 6- |: 2- :|')
    expect(bars.map((b) => b.endings)).toEqual([undefined, [1], [2], undefined, undefined])
  })
})

describe('parseSongChart: errors', () => {
  it.each<[string, number, RegExp]>([
    ['', 1, /empty.*1 4 5 1/],
    ['  \n | ', 1, /empty/],
    ['1 4\n5 9', 2, /Can't read "9".*number.*letter/],
    ['1 Gz7', 1, /"Gz7".*G7.*Gm/],
    // A chord the app has only in a simpler form: which one to write.
    ['Am6', 1, /"Am6": write Am,/],
    ['Bm11', 1, /"Bm11": write Bm9,/],
    ['Calt', 1, /"Calt": write C7#9,/],
    ['C6/9', 1, /"C6\/9": write C6,/],
    ['Am(maj7)', 1, /"Am\(maj7\)": write Am,/],
    ['A7sus4/E', 1, /"A7sus4\/E": write Asus4\/E,/],
    ['E7(#9,b13)', 1, /write E7#9,/],
    ['1 2-6', 1, /"2-6": write 2-,/],
    ['1 2-11', 1, /"2-11": write 2-9,/],
    ['16/9', 1, /"16\/9": write 16,/],
    ['6-maj7', 1, /"6-maj7": write 6-,/],
    ['G5/D', 1, /"G5\/D": write G or Gm/],
    ['1 45', 1, /"45": write 4 or 4-.*space/],
    ['1-4', 1, /"1-4": write 1 4$/],
    ['1645', 1, /Can't read "1645": write a number/],
    ['1 57sus', 1, /"57sus": write 5sus4/],
    ['1-4-5', 1, /write 1 4 5/],
    ['1 am', 1, /"am": write Am/],
    ['G5', 1, /"G5": write G/],
    ['1 9z', 1, /Can't read "9z".*number.*letter/],
    ['Chorus: 1 4', 1, /"Chorus:".*\[Chorus\]/],
    ['1 : 4', 1, /":".*\|: 1 4 :\|/],
    ['1(b7)', 1, /Can't read "1b7"/],
    ['<(4 5)>', 1, /"<".*<4>/],
    ['% 1', 1, /"%".*no bar before/],
    ['1 (4 %)', 1, /"%".*own bar/],
    ['1 (4 N.C.)', 1, /"N.C.".*own bar/],
    ['1\n(4 5', 2, /"\(4 5" needs its closing \)/],
    ['1 4)', 1, /"\)".*\(/],
    ['1 ()', 1, /Empty brackets/],
    ['(1 2 3 4 5 6 7 1 2)', 1, /at most 8/],
    ['1 <4', 1, /"<4": write <4>/],
    ['1 4>', 1, /"4>": write >4.*<4>/],
    ['1 > 4', 1, /">": write it right before its chord/],
    ['1 >(4 5)', 1, /">": write it right before its chord/],
    ['1 <>', 1, /"<>"/],
    ['1 ><4>', 1, /push or a diamond/],
    ['1\n[Verse', 2, /\[Verse\]/],
    ['[] 1', 1, /name.*\[Verse\]/i],
    ['1 4 5\n[Verse]\n[Chorus] 1', 2, /\[Verse\].*no bars/],
    ['1\n[Chorus]', 2, /\[Chorus\].*no bars/],
    ['1\n|: 4 5', 2, /never goes back.*:\|/],
    ['|: 1 |: 4 :|', 1, /never goes back/],
    [':| 1', 1, /nothing to repeat/i],
    ['|: 1 :| :|', 1, /nothing to repeat/i],
    ['1 |: x3 4 :|', 1, /"x3".*after.*:\|/],
    ['|: 1 :| x1', 1, /x1.*x2 or more/],
    ['|: 1 1: 5 :|\n1: 4', 2, /pass 1.*twice/i],
    ['|: 1 2: 5 :| 3: 4', 1, /no ending for pass 1.*1:/],
    ['|: 1 1: 5 :| 3: 4', 1, /no ending for pass 2.*2:/],
    ['|: 1 1: 5 :| x3 2: 4', 1, /no ending for pass 3.*3:/],
    ['|: 1 1: 5 :|', 1, /no ending for pass 2.*2:/],
    ['1 1: 5\n2: 4', 1, /ending 1.*:\|/i],
    ['|: 1 1: :| 2: 4', 1, /ending 1.*no bars/i],
    ['1 2:', 1, /ending 2.*no bars/i],
    ['1 1,2: :|', 1, /ending 1,2.*no bars/i],
  ])('%j stops at line %i', (text, line, message) => {
    const e = error(text)
    expect(e.message).toMatch(message)
    expect(e.line).toBe(line)
  })

  it('reads a chord with its color in brackets as one bar, and brackets after a number as a split bar', () => {
    expect(short(parse('D7(9) Am7(b5) C(add9) G7(9,13)'))).toEqual(['29', '6ø', '1add9', '513'])
    expect(short(parse('>D7(9) <Am7(9)>(2- 5)'))).toEqual(['>29', '<6-9', '2- 5@2'])
    expect(short(parse('1(4) b7(5)'))).toEqual(['1', '4', 'b7', '5'])
  })

  it('says a degree of a slash bass in the key', () => {
    expect(error('1/G').message).toMatch(/Can't read "1\/G"/)
  })
})

describe('formatSongChart', () => {
  it('writes sections, repeats and endings on lines of their own, four bars a line', () => {
    const text = [
      '[Verse]',
      '|: 1 (2- 5) 1/3 4',
      '1 5',
      '1: 57 % :|',
      '2: >1 <4>',
      '1 1',
      '[Chorus]',
      '|: 6- N.C. :| x3',
    ].join('\n')
    expect(formatSongChart(parse(text))).toBe(text.replace('57 %', '57 57'))
  })

  it('keeps a secondary dominant as one', () => {
    expect(formatSongChart(parse('V7/V 57'))).toBe('V7/V 57')
  })

  it('reads the fixture back', () => {
    const bars = parse(formatSongChart(SONG.bars), SONG.key)
    expect(bars).toEqual(SONG.bars)
  })

  it('writes a bar without a chord of its own as the chord that goes on', () => {
    const bars = parse('N.C. (1 4) 5').map((b, i) => (i === 2 ? { ...b, chords: [] } : b))
    expect(formatSongChart(bars)).toBe('N.C. (1 4) 4')
    expect(formatSongChart([{ time: [4, 4], chords: [] }])).toBe('N.C.')
  })

  it('writes back every chart it can read (400 made-up ones)', () => {
    let seed = 7
    const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n
    const pick = <T>(list: readonly T[]) => list[rnd(list.length)]!
    const degrees = ['1', 'b2', '2', 'b3', '3', '4', '#4', '5', 'b6', '6', 'b7', '7']
    const qualities = Object.keys(QUALITIES) as QualityId[]
    const times = [
      [4, 4],
      [3, 4],
      [6, 8],
      [12, 8],
      [7, 8],
      [2, 4],
    ] as const
    const one = (): string => {
      const c = pick(degrees) + QUALITIES[pick(qualities)].number + (rnd(5) ? '' : `/${pick(degrees)}`)
      return [`>${c}`, `<${c}>`, c, c, c, c, 'V7/ii'][rnd(7)]!
    }
    const bar = () =>
      rnd(9) ? (rnd(4) ? one() : `(${Array.from({ length: 1 + rnd(8) }, one).join(' ')})`) : 'N.C.'
    const run = () => Array.from({ length: 1 + rnd(6) }, bar).join(' ')
    const part = () => {
      const kind = rnd(5)
      if (kind < 2) return run()
      if (kind === 2) return `|: ${run()} :|${rnd(2) ? ` x${2 + rnd(4)}` : ''}`
      const last = rnd(2) ? ' :|' : ''
      if (kind === 3) return `|: ${run()} 1: ${run()} :| 2: ${run()}${last}`
      return `|: ${run()} 1,3: ${run()} :| 2: ${run()} :|\n4: ${run()}${last}`
    }
    for (let n = 0; n < 400; n++) {
      const time = pick(times)
      const text = Array.from({ length: 1 + rnd(5) }, (_, i) => (rnd(2) ? `[Part ${i}] ` : '') + part())
      const bars = parse(text.join('\n'), C, time)
      expect(parse(formatSongChart(bars), C, time)).toEqual(bars)
      // Split bars change inside their bar, in order.
      for (const b of bars) {
        const at = b.chords.map((c) => c.at)
        expect(at.every((t, i) => Number.isInteger(t) && t < barTicks(b) && t > (at[i - 1] ?? -1))).toBe(true)
      }
    }
  })
})

describe('renumberBars', () => {
  it('counts a minor chart from its relative major and back, hits and places kept', () => {
    const own = parse('1- (b6 >b3) <b7/2> 57', { tonic: 'A', mode: 'minor' })
    const shown = renumberBars(own, 'A', 'C')
    expect(formatSongChart(shown)).toBe('6- (4 >1) <5/7> 37')
    expect(renumberBars(shown, 'C', 'A')).toEqual(own)
  })

  it('reads letters from the relative major the same way', () => {
    const typed = parse('Am F C E7', C)
    expect(formatSongChart(renumberBars(typed, 'C', 'A'))).toBe('1- b6 b3 57')
  })

  it('moves what a secondary dominant aims at with it', () => {
    expect(formatSongChart(renumberBars(parse('V7/vi'), 'C', 'A'))).toBe('V7/I')
  })

  it('keeps to numbers a chart can say when the two tonics are spelled apart', () => {
    // F# major counted from Eb minor, its relative by sound: F# = Gb is the b3.
    expect(formatSongChart(renumberBars(parse('1 4 5 6-'), 'F#', 'Eb'))).toBe('b3 b6 b7 1-')
  })
})

describe('recount', () => {
  it('writes a secondary dominant that still reads, however far the new key is', () => {
    const pcs = (bars: SongBar[], key: Key) =>
      bars.flatMap((b) =>
        realize([...b.chords], key.tonic).map((c) => `${Note.chroma(c.root)} ${QUALITIES[c.quality].number}`),
      )
    const text = '1 V/V 5 V7/IV 4 V7/vi 6- V7/ii 2- vii°/V 57'
    const bars = parse(text)
    for (const tonic of MAJOR_KEYS) {
      // Home in its relative minor, shown and typed from the major.
      const minor = relativeMinor(tonic)
      const far = renumberBars(renumberBars(bars, 'C', minor), minor, tonic)
      const key: Key = { tonic, mode: 'major' }
      expect(pcs(parse(formatSongChart(far), key), key), tonic).toEqual(pcs(bars, C))
    }
    // C, D and G from A, by way of F#: the b3, the 5 of the b7, the b7.
    const far = renumberBars(renumberBars(parse('1 V/V 5'), 'C', 'F#'), 'F#', 'A')
    expect(formatSongChart(far)).toBe('b3 V/bVII b7')
    const A: Key = { tonic: 'A', mode: 'major' }
    expect(pcs(parse('b3 V/bVII b7', A), A)).toEqual(pcs(parse('1 V/V 5'), C))
    expect(formatSongChart(renumberBars(parse('1 V/V 5'), 'C', 'G'))).toBe('4 V/I 1')
  })

  it('counts the same music from another key', () => {
    const song = recount(SONG, { tonic: 'E', mode: 'minor' })
    expect(song.key).toEqual({ tonic: 'E', mode: 'minor' })
    expect(formatSongChart(song.bars)).toBe(
      ['[Verse]', '|: b3 b6', '1: b77 :|', '2: (b77 >b3)', '[Chorus]', '1- <b6> b3/5 N.C.'].join('\n'),
    )
    const sound = (s: typeof song) =>
      realize(
        s.bars.flatMap((b) => [...b.chords]),
        s.key.tonic,
      ).map((c) => c.symbol)
    expect(sound(song)).toEqual(sound(SONG))
    const first = song.tracks[0]!.bars[0]![0]!.notes[0]!
    expect(first).toMatchObject({ note: 'G', degree: 'b3', string: 3, fret: 0, midi: 55 })
    expect(recount(song, SONG.key)).toEqual(SONG)
  })

  // The same music in every key a song can have, as a file without a key signature says it: counted from C major.
  const MAJOR = '1 2- 3- 4 5 6- 7° b3 b6 b7 4- #1°7 #4°7 57 1/3 5/7 6/#1 3/#5 4/6 b7/2'
  const MINOR = '1- 2ø b3 4- 5- b6 b7 57 7°7 4 1-/b3 1-/b7 57/7 b6/1 b3/5 4/6'
  const CHARTS: [string, Key['mode'], string][] = [
    ['C', 'major', 'C Dm Em F G Am Bdim Eb Ab Bb Fm C#dim7 F#dim7 G7 C/E G/B A/C# E/G# F/A Bb/D'],
    ['G', 'major', 'G Am Bm C D Em F#dim Bb Eb F Cm G#dim7 C#dim7 D7 G/B D/F# E/G# B/D# C/E F/A'],
    ['D', 'major', 'D Em F#m G A Bm C#dim F Bb C Gm D#dim7 G#dim7 A7 D/F# A/C# B/D# F#/A# G/B C/E'],
    ['A', 'major', 'A Bm C#m D E F#m G#dim C F G Dm A#dim7 D#dim7 E7 A/C# E/G# F#/A# C#/E# D/F# G/B'],
    ['E', 'major', 'E F#m G#m A B C#m D#dim G C D Am E#dim7 A#dim7 B7 E/G# B/D# C#/E# G#/B# A/C# D/F#'],
    ['B', 'major', 'B C#m D#m E F# G#m A#dim D G A Em B#dim7 E#dim7 F#7 B/D# F#/A# G#/B# D#/F## E/G# A/C#'],
    [
      'F#',
      'major',
      'F# G#m A#m B C# D#m E#dim A D E Bm F##dim7 B#dim7 C#7 F#/A# C#/E# D#/F## A#/C## B/D# E/G#',
    ],
    ['Db', 'major', 'Db Ebm Fm Gb Ab Bbm Cdim Fb Bbb Cb Gbm Ddim7 Gdim7 Ab7 Db/F Ab/C Bb/D F/A Gb/Bb Cb/Eb'],
    ['Ab', 'major', 'Ab Bbm Cm Db Eb Fm Gdim Cb Fb Gb Dbm Adim7 Ddim7 Eb7 Ab/C Eb/G F/A C/E Db/F Gb/Bb'],
    ['Eb', 'major', 'Eb Fm Gm Ab Bb Cm Ddim Gb Cb Db Abm Edim7 Adim7 Bb7 Eb/G Bb/D C/E G/B Ab/C Db/F'],
    ['Bb', 'major', 'Bb Cm Dm Eb F Gm Adim Db Gb Ab Ebm Bdim7 Edim7 F7 Bb/D F/A G/B D/F# Eb/G Ab/C'],
    ['F', 'major', 'F Gm Am Bb C Dm Edim Ab Db Eb Bbm F#dim7 Bdim7 C7 F/A C/E D/F# A/C# Bb/D Eb/G'],
    ['A', 'minor', 'Am Bm7b5 C Dm Em F G E7 G#dim7 D Am/C Am/G E7/G# F/A C/E D/F#'],
    ['E', 'minor', 'Em F#m7b5 G Am Bm C D B7 D#dim7 A Em/G Em/D B7/D# C/E G/B A/C#'],
    ['B', 'minor', 'Bm C#m7b5 D Em F#m G A F#7 A#dim7 E Bm/D Bm/A F#7/A# G/B D/F# E/G#'],
    ['F#', 'minor', 'F#m G#m7b5 A Bm C#m D E C#7 E#dim7 B F#m/A F#m/E C#7/E# D/F# A/C# B/D#'],
    ['C#', 'minor', 'C#m D#m7b5 E F#m G#m A B G#7 B#dim7 F# C#m/E C#m/B G#7/B# A/C# E/G# F#/A#'],
    ['G#', 'minor', 'G#m A#m7b5 B C#m D#m E F# D#7 F##dim7 C# G#m/B G#m/F# D#7/F## E/G# B/D# C#/E#'],
    ['D#', 'minor', 'D#m E#m7b5 F# G#m A#m B C# A#7 C##dim7 G# D#m/F# D#m/C# A#7/C## B/D# F#/A# G#/B#'],
    ['Bb', 'minor', 'Bbm Cm7b5 Db Ebm Fm Gb Ab F7 Adim7 Eb Bbm/Db Bbm/Ab F7/A Gb/Bb Db/F Eb/G'],
    ['F', 'minor', 'Fm Gm7b5 Ab Bbm Cm Db Eb C7 Edim7 Bb Fm/Ab Fm/Eb C7/E Db/F Ab/C Bb/D'],
    ['C', 'minor', 'Cm Dm7b5 Eb Fm Gm Ab Bb G7 Bdim7 F Cm/Eb Cm/Bb G7/B Ab/C Eb/G F/A'],
    ['G', 'minor', 'Gm Am7b5 Bb Cm Dm Eb F D7 F#dim7 C Gm/Bb Gm/F D7/F# Eb/G Bb/D C/E'],
    ['D', 'minor', 'Dm Em7b5 F Gm Am Bb C A7 C#dim7 G Dm/F Dm/C A7/C# Bb/D F/A G/B'],
  ]
  it.each(CHARTS)(
    'gives %s %s its own numbers and names back, whatever it was counted from',
    (tonic, mode, letters) => {
      const key = { tonic, mode }
      const numbers = mode === 'major' ? MAJOR : MINOR
      const names = (s: Song) =>
        realize(
          s.bars.flatMap((b) => [...b.chords]),
          s.key.tonic,
        ).map((c) => c.symbol)
      for (const from of [
        { tonic: 'C', mode: 'major' },
        { tonic: 'E', mode: 'major' },
        { tonic: 'Eb', mode: 'major' },
        { tonic: 'A', mode: 'minor' },
        key,
      ] as const) {
        const song = recount({ ...SONG, key: from, tracks: [], bars: parse(letters, from) }, key)
        expect(names(song), `from ${from.tonic} ${from.mode}`).toEqual(letters.split(' '))
        expect(song.bars.map((b) => formatSongChart([b])).join(' ')).toBe(numbers)
      }
    },
  )

  it('names a note from the new key: the Bb of G is the b5 of E', () => {
    const midi = midiAt(TUNINGS.standard, 3, 3)
    const beat = { at: 0, dur: QUARTER, value: 4, dots: 0, voice: 0 } as const
    const note = { string: 3, fret: 3, midi, ...spellFrom('G', midi, 'major'), tech: [] }
    const track = { ...SONG.tracks[0]!, bars: [[{ ...beat, notes: [note] }]] }
    const song = recount({ ...SONG, tracks: [track] }, { tonic: 'D', mode: 'minor' })
    expect(song.tracks[0]!.bars[0]![0]!.notes[0]).toMatchObject({ note: 'Bb', degree: 'b6' })
  })

  it('leaves drums alone and lets go of the typed text, whose numbers no longer hold', () => {
    const kick = { string: 0, fret: 0, midi: 36, note: 'C', degree: '4', tech: [] }
    const beat = { at: 0, dur: QUARTER, value: 4, dots: 0, voice: 0, notes: [kick] } as const
    const drums = { name: 'Drums', kind: 'drums', bars: [[beat]] } as const
    const song = recount({ ...SONG, tracks: [drums], text: '1 4' }, { tonic: 'D', mode: 'major' })
    expect(song.tracks[0]).toEqual(drums)
    expect(song).not.toHaveProperty('text')
  })
})

describe('transpose', () => {
  const typed = { ...SONG, source: 'typed', tracks: [], text: 'G C' } as const
  it('moves a chart to another tonic, its numbers kept', () => {
    const song = transpose(typed, 'Bb')
    expect(song.key).toEqual({ tonic: 'Bb', mode: 'major' })
    expect(song.bars).toBe(typed.bars)
    // Typed in letters, the text would still say the old key.
    expect(song).not.toHaveProperty('text')
  })

  it('leaves a song with tracks as it is', () => {
    expect(transpose(SONG, 'Bb')).toBe(SONG)
  })
})
