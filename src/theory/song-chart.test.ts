import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { QUALITIES, type QualityId } from './chords'
import { midiAt, TUNINGS } from './fretboard'
import { spellFrom } from './licks'
import { formatBars, parseBars, realize } from './numbers'
import { MAJOR_KEYS, relativeMinor } from './scales'
import { barTicks, playOrder, QUARTER, sectionsOf, type SongBar } from './song'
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
    ['1 Gsus7', 1, /"Gsus7".*G7.*Gm/],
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
    // C, D and G from A, by way of F#: no chart reads the numeral of that D (bbVI/#vi).
    const far = renumberBars(renumberBars(parse('1 V/V 5'), 'C', 'F#'), 'F#', 'A')
    expect(formatSongChart(far)).toBe('#2 4 #6')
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
