import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { chordSymbol } from './chords'
import { midiAt, TUNINGS } from './fretboard'
import { spellFrom } from './licks'
import { realize } from './numbers'
import { PROGRESSIONS } from './progressions'
import { MAJOR_KEYS, relativeMinor, SCALES } from './scales'
import { QUARTER, type Song, type SongBar, type SongBeat, type SongNote, type SongTrack } from './song'
import { detectChords, detectKeys, outsideChords, sectionScales } from './song-analysis'
import { parseSongChart } from './song-chart'
import { SONG } from './song.fixture'
import type { Key, Tuning } from './types'

const major = (tonic: string): Key => ({ tonic, mode: 'major' })
const minor = (tonic: string): Key => ({ tonic, mode: 'minor' })
const C = major('C')

const BASE: Song = { ...SONG, source: 'typed', key: C, tracks: [], bars: [] }
/** A typed song, in C unless said: a wrong key on purpose where the key is what is asked. */
const chart = (text: string, key = C): Song => ({ ...BASE, key, bars: parseSongChart(text, key) })

const beat = (at: number, dur: number, notes: SongNote[]): SongBeat => ({
  at: at * QUARTER,
  dur: dur * QUARTER,
  value: 4,
  dots: 0,
  voice: 0,
  notes,
})
const named = (name: string): SongNote => {
  const midi = Note.midi(name)!
  return { string: 0, fret: 0, midi, ...spellFrom('C', midi), tech: [] }
}
/** Bars of notes: 'C4 E4+G4:2 -:1' = a quarter, two notes for two, a rest. */
const line = (bars: string[], kind: 'other' | 'drums' = 'other'): SongTrack => ({
  name: 'Line',
  kind,
  bars: bars.map((bar) => {
    let at = 0
    return bar
      .split(' ')
      .filter(Boolean)
      .map((t) => {
        const [names = '', dur = '1'] = t.split(':')
        at += Number(dur)
        return beat(at - Number(dur), Number(dur), names === '-' ? [] : names.split('+').map(named))
      })
  }),
})
/** Bars of tab: '6/3 5/2:2' = string 6 fret 3 for a quarter, string 5 fret 2 for two. */
const tab = (bars: string[], tuning: Tuning = TUNINGS.standard, capo = 0): SongTrack => ({
  name: 'Guitar',
  kind: 'strings',
  tuning,
  capo,
  bars: line(bars.map((b) => b.replace(/[^ :+]+(?=[ :+]|$)/g, (t) => (/\//.test(t) ? 'C4' : t)))).bars.map(
    (beats, i) => {
      const places = bars[i]!.split(' ').filter(Boolean)
      return beats.map((b, j) => ({
        ...b,
        notes: b.notes.map((_, k) => {
          const [string = 1, fret = 0] = places[j]!.split(':')[0]!.split('+')[k]!.split('/').map(Number)
          const midi = midiAt(tuning, string, fret)
          return { string, fret, midi, ...spellFrom('C', midi), tech: [] }
        }),
      }))
    },
  ),
})
/** A file: tracks without a chord named, in 4/4. */
const file = (tracks: SongTrack[], key = C): Song => ({
  ...BASE,
  source: 'file',
  key,
  tracks,
  bars: tracks[0]!.bars.map(() => ({ time: [4, 4], chords: [] })),
})
const name = ({ tonic, mode }: Key) => `${tonic} ${mode}`

describe('detectKeys: chords', () => {
  it.each([
    ['G D Em C', 'G major'],
    ['F Bb C F', 'F major'],
    ['D A Bm G D', 'D major'],
    ['Eb Cm Fm Bb7', 'Eb major'],
    ['Fm7 Bb7 Ebmaj7 Ebmaj7', 'Eb major'],
    ['D C G D', 'D major'],
    ['E A E B7 E', 'E major'],
    ['Am F G Am', 'A minor'],
    ['Em Am B7 Em', 'E minor'],
    ['Cm Ab Fm G7 Cm', 'C minor'],
    ['Bm7b5 E7 Am7 Am7', 'A minor'],
    ['F#m D E F#m', 'F# minor'],
    ['A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7', 'A major'],
    ['E7 A7 B7', 'E major'],
    ['Bb7 Bb7 Eb7 Eb7 F7 Bb7', 'Bb major'],
    ['Am7 Am7 D7 D7', 'A minor'],
    ['E7', 'E major'],
    ['Em7 Em7 Em7 Em7', 'E minor'],
    ['C E7 Am C7 F D7 G7 C', 'C major'],
    ['A D Dm A', 'A major'],
    // A maj7 is a home or a 4, never the 5 of a minor key: borrowed chords around a Cmaj7.
    ['Cmaj7 Fm7 Bb7 Cmaj7', 'C major'],
    ['Cmaj7 Fm Cmaj7 Fm', 'C major'],
    ['Gmaj7 Cm7 F7 Gmaj7', 'G major'],
  ])('%s is in %s', (text, expected) => {
    const [best] = detectKeys(chart(text))
    expect(name(best!.key)).toBe(expected)
    expect(best!.sure).toBeGreaterThan(0.4)
  })

  it('finds every library progression in all twelve keys', () => {
    for (const p of PROGRESSIONS)
      for (const k of MAJOR_KEYS) {
        // Between a key and its relative minor by nature: either, as long as it isn't sure.
        if (p.text === '4 1 5 6-') continue
        // 6- 4 1 5 is a minor home; the others are home on their 1 (the funk vamp's is minor).
        const mode = p.text.startsWith('1-7') ? 'minor' : 'major'
        const home = p.text.startsWith('6-') ? minor(relativeMinor(k)) : { tonic: k, mode }
        const [best] = detectKeys({ ...chart(p.text), key: major(k) })
        expect([p.name, Note.chroma(best!.key.tonic), best!.key.mode]).toEqual([
          p.name,
          Note.chroma(home.tonic),
          home.mode,
        ])
      }
  })

  it('is sure of a cadence, less sure of a loop, and unsure between a key and its relative minor', () => {
    const sure = (text: string) => detectKeys(chart(text))[0]!.sure
    expect(sure('C F G7 C')).toBeGreaterThan(0.85)
    expect(sure('Am Dm E7 Am')).toBeGreaterThan(0.85)
    expect(sure('Am F C G')).toBeLessThan(0.8)
    for (const text of ['C Am C Am', 'F C G Am']) {
      const [first, second] = detectKeys(chart(text))
      expect([name(first!.key), name(second!.key)].sort()).toEqual(['A minor', 'C major'])
      expect(first!.sure).toBeLessThan(0.75)
    }
  })

  it('goes from best to worst and never adds up to more than 1', () => {
    const keys = detectKeys(chart('G D Em C'))
    const sures = keys.map((k) => k.sure)
    expect(sures).toEqual([...sures].sort((a, b) => b - a))
    expect(sures.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(1.000001)
  })

  it('counts a chord by how long it sounds, repeats played', () => {
    const [best] = detectKeys(chart('|: G (C D) :| x4 [Out] G'))
    expect(name(best!.key)).toBe('G major')
  })

  it("keeps the song's own spelling of a key", () => {
    const [best] = detectKeys(chart('1 4 5 1', major('Gb')))
    expect(best!.key).toEqual(major('Gb'))
  })
})

describe('detectKeys: notes', () => {
  it.each<[string, string[]]>([
    ['G major', ['G4 B4 D5 B4', 'C5 A4 F#4 A4', 'B4 G4 A4 F#4', 'G4:4']],
    ['D minor', ['D4 F4 A4 F4', 'G4 Bb4 A4:2', 'F4 E4 D4 C4', 'E4 C#4 D4:2']],
    ['E minor', ['E4 G4 A4 B4', 'D5 B4 A4 G4', 'E4 G4 A4 G4', 'E4:4']],
    ['Eb major', ['Eb4 G4 Bb4 G4', 'Ab4 F4 D4 F4', 'G4 Eb4 F4 D4', 'Eb4:4']],
  ])('a melody without chords in %s', (expected, bars) => {
    const [best] = detectKeys(file([line(bars)]))
    expect(name(best!.key)).toBe(expected)
  })

  it('is unsure of a single bar', () => {
    const [best] = detectKeys(file([line(['A4 C#5 E5 F#5'])]))
    expect(best!.sure).toBeLessThan(0.6)
  })

  it('hears the chords the tracks play', () => {
    const song = file([line(['D3+F#3+A3:4', 'G3+B3+D4:4', 'A3+C#4+G4:4', 'D3+F#3+A3:4'])])
    const [best] = detectKeys(song)
    expect(name(best!.key)).toBe('D major')
    expect(best!.sure).toBeGreaterThan(0.8)
  })

  it('leaves the drums out, and says nothing of a song without a note', () => {
    expect(detectKeys(file([line(['C2 D2 C2 D2'], 'drums')], major('E')))).toEqual([
      { key: major('E'), sure: 0 },
    ])
  })
})

describe('detectChords', () => {
  const symbols = (song: Song) =>
    detectChords(song).bars.map((b) =>
      realize([...b.chords], song.key.tonic)
        .map((c, i) => c.symbol + (b.chords[i]!.at ? `@${b.chords[i]!.at / QUARTER}` : ''))
        .join(' '),
    )

  it('names strummed chords, a bass that is not the root included', () => {
    const song = file(
      [line(['G2+B2+D3+G3:4', 'B2+D3+G3:4', 'F#2+A2+D3:4', 'E2+B2+G3+D4:4', 'A2+E3+G3+C#4:4'])],
      major('G'),
    )
    expect(symbols(song)).toEqual(['G', 'G/B', 'D/F#', 'Em7', 'A7'])
  })

  it('names arpeggios', () => {
    const song = file([line(['C3 G3 E4 G3', 'A2 E3 C4 E3', 'F2 C3 A3 C3', 'B2 G3 D4 F4'])])
    expect(symbols(song)).toEqual(['C', 'Am', 'F', 'G7/B'])
  })

  it('names a lone line only where it spells the chord out', () => {
    // A tune in G: its second bar has the notes of an Em7 but the 5th, its third those of an F#m7b5.
    const song = file([line(['G3 D4 B3 D4', 'E4 D4 C4 G4', 'F#4 E4 C4 A3', 'E3 B3 G4 B3'])], major('G'))
    expect(symbols(song)).toEqual(['G', '', '', 'Em'])
  })

  it('names what a bass line and a melody make together', () => {
    const bass = line(['A2:2 E2:2', 'D3:2 A2:2', 'E2:4', 'A2:4'])
    const melody = line(['C4 E4 A4 B4:0.5 A4:0.5', 'F4 A4 D4 E4:0.5 F4:0.5', 'G#4 B4 D5 B4', 'A4 C5 E5:2'])
    expect(symbols(file([bass, melody], minor('A')))).toEqual(['Am', 'Dm', 'E7', 'Am'])
  })

  it('splits a bar whose halves clearly differ', () => {
    const song = file([line(['C3+E3+G3:2 G2+B2+D3:2', 'C3+E3+G3:2 A2+C3+E3:2', 'C3+E3+G3:2 C3+E3+G3:2'])])
    expect(symbols(song)).toEqual(['C G@2', 'C Am@2', 'C'])
  })

  it('says nothing where it is not clear: a riff, bare 5ths, a rest', () => {
    const strums = ['E2+B2+G3:4', 'A2+E3+C4:4', 'E2+B2+G3:4']
    const song = file([line(['E2 F2 E2 Bb2', 'E2+B2:2 G2+D3:2', '-:4', ...strums])], minor('E'))
    expect(symbols(song)).toEqual(['', '', '', 'Em', 'Am', 'Em'])
    // The band sits out what it can't name, and plays through a rest.
    expect(detectChords(song).bars.map((b) => !!b.silent)).toEqual([true, true, false, false, false, false])
  })

  it('leaves a tune without a chart, instead of a chart of N.C.', () => {
    const tune = ['E4 D4 C4 G4', 'F#4 E4 C4 A3', 'G4 A4 E4 D4', 'B3 A3 E4 F#4']
    const alone = file([line(tune)], major('G'))
    expect(detectChords(alone)).toBe(alone)
    // One bar that spells a chord doesn't make a chart of the rest.
    const one = file([line([...tune, 'G3 D4 B3 D4', '-:4', '-:4'])], major('G'))
    expect(detectChords(one)).toBe(one)
    // Half the bars that sound do.
    const half = file([line([...tune.slice(0, 2), 'G3 D4 B3 D4', '-:4', 'E3 B3 G4 B3'])], major('G'))
    expect(symbols(half)).toEqual(['', '', 'G', '', 'Em'])
  })

  it('lets a chord go on under notes that fit it, but never under a bass that leaves it', () => {
    const bass = line(['C2:4', 'C2:4', 'D2:4'])
    const lead = line(['E4 G4 E4 C5', 'G4:4', 'A3 C4 A3:2'])
    const song = detectChords(file([bass, lead]))
    expect(song.bars.map((b) => [b.chords.length, !!b.silent])).toEqual([
      [1, false],
      [0, false],
      [0, true],
    ])
  })

  it('goes on into a later ending from before the first', () => {
    const chords = line(['C3+E3+G3:4', 'G4:4', 'F2+A2+C3:4', 'G2+B2+D3:4', 'A3 C4 A3:2', 'D4:4'])
    const song = file([chords])
    const signs: Partial<SongBar>[] = [{}, { open: true }, {}, { endings: [1], close: 2 }, { endings: [2] }]
    const bars = song.bars.map((b, i) => ({ ...b, ...signs[i] }))
    expect(symbols({ ...song, bars })).toEqual(['C', '', 'F', 'G', '', ''])
    // A D fits the G of the first ending, but not the F that goes on.
    expect(
      detectChords({ ...song, bars })
        .bars.map((b) => !!b.silent)
        .slice(4),
    ).toEqual([false, true])
  })

  it('does not guess between a Bm and a G/B, nor hear a suspension in a move from D to G', () => {
    const bass = line(['B1:4', 'D2:2 G1:2', 'D2:4'])
    const lead = line(['D4:4', 'D3 A3 B3 G3', 'G3+A3+D4:4'])
    expect(symbols(file([bass, lead], major('G')))).toEqual(['', 'G/D', 'Dsus4'])
  })

  it('hears a short 3rd over a held bass, and a missing 5th', () => {
    const song = file([
      line(['C2:4', 'G1:4', 'A1:4']),
      line(['G3:0.5 C4:0.5 D4:0.5 C4:0.5 E4:0.5 C4:1.5', 'B3 D4 G4 E4', 'C4:2 G3:2']),
    ])
    expect(symbols(song)).toEqual(['C', 'G', 'Am7'])
  })

  it('leaves out drums and dead notes', () => {
    const dead = line(['C#3+E3+G3+Bb3:4'])
    const muted: SongTrack = {
      ...dead,
      bars: dead.bars.map((b) =>
        b.map((x) => ({ ...x, notes: x.notes.map((n) => ({ ...n, tech: ['mute'] })) })),
      ),
    }
    expect(symbols(file([line(['C3+E3+G3:4']), muted, line(['C#2 D2 C#2 D2'], 'drums')]))).toEqual(['C'])
  })

  it('names them from the key: in Eb a D#-sounding root is Eb', () => {
    const song = file([line(['Eb3+G3+Bb3:4', 'Ab2+C3+Eb3:4'])], major('Eb'))
    expect(detectChords(song).bars.map((b) => b.chords[0]!.degree)).toEqual(['1', '4'])
  })

  it('leaves a song that names its chords as it is', () => {
    expect(detectChords(SONG)).toBe(SONG)
  })
})

describe('outsideChords', () => {
  const found = (text: string, key: Key, from?: string) => {
    const song = chart(text, key)
    return outsideChords(song, from).map(({ bar, chord, kind, words }) => {
      const c = song.bars[bar]!.chords[chord]!
      const [r] = realize([c], key.tonic)
      return `${chordSymbol(r!.root, c.quality)}: ${kind}, ${words}`
    })
  }

  it.each<[string, Key]>([
    ['1 5 6- 4 2-7 3- 57 7ø 1maj7 4add9 5sus4 46 5+ 57b9 1', major('G')],
    ['17 47 17 17 47 47 17 17 57 47 17 57', major('A')],
    ['17 49 57#9 513', major('E')],
    // A blues still, with a plain 1 at the end or on the way up.
    ['17 47 17 17 47 47 17 17 57 47 17 1', major('G')],
    ['17 47 17 17 47 47 1/5 17 57 47 17 16', major('G')],
    ['1- b6 b3 b7 4- 5- 57 7°7 2ø 57b9', minor('A')],
    ['1-7 4-7 57 1-7', minor('A')],
  ])('%s has none in its key', (text, key) => {
    expect(found(text, key)).toEqual([])
  })

  it.each<[string, Key, string[]]>([
    ['1 4 4- 1', major('G'), ['Cm: borrowed, borrowed from G minor']],
    ['1 b6 b7 1', major('C'), ['Ab: borrowed, borrowed from C minor', 'Bb: borrowed, borrowed from C minor']],
    ['1 b3 4 1', major('D'), ['F: borrowed, borrowed from D minor']],
    ['1- 4 1-', minor('A'), ['D: borrowed, borrowed from A major']],
    [
      '1 37 6- 17 4 27 57 1',
      major('C'),
      ['E7: secondary, the 5 of the 6', 'C7: secondary, the 5 of the 4', 'D7: secondary, the 5 of the 5'],
    ],
    ['1 67 2- 5', major('G'), ['E7: secondary, the 5 of the 2']],
    ['1 2 5 1', major('G'), ['A: secondary, the 5 of the 5']],
    ['1 27 27 57', major('G'), ['A7: secondary, the 5 of the 5', 'A7: secondary, the 5 of the 5']],
    ['1- 17 4- 5 1-', minor('A'), ['A7: secondary, the 5 of the 4']],
    ['1 #1°7 2- 5', major('C'), ['C#dim7: secondary, leads up to the 2']],
    ['1 b67 57 1', major('C'), ['Ab7: outside, a half step above the 5']],
    ['1 2 4 1', major('C'), ['D: outside, from C Lydian']],
    ['1 17 4 1', major('C'), ['C7: secondary, the 5 of the 4']],
    ['1 b2 1', major('E'), ['F: outside, from E Phrygian']],
    ['1 #4 1', major('C'), ['F#: outside, outside C major']],
  ])('%s in %j', (text, key, expected) => {
    expect(found(text, key)).toEqual(expected)
  })

  it('judges a chord in the first ending by the bar it goes back to', () => {
    expect(found('|: 5 1 1: 27 :| 2: 1', major('C'))).toEqual(['D7: secondary, the 5 of the 5'])
  })

  it('can number the words from the relative major', () => {
    expect(found('1- 17 4- 5 1-', minor('A'), 'C')).toEqual(['A7: secondary, the 5 of the 2'])
  })
})

describe('sectionScales', () => {
  const pick = (song: Song) =>
    sectionScales(song).map((s) => [s.section.name, s.tonic, s.scale, s.window.join('-'), s.place, s.why])

  it('gives a chart the pentatonic of its key, box 1, and stays there', () => {
    expect(pick(chart('[Verse] 1 5 6- 4 [Chorus] 4 5 1', major('G')))).toEqual([
      ['Verse', 'G', 'major-pentatonic', '2-5', 'box 1', 'all its chords are in G major'],
      ['Chorus', 'G', 'major-pentatonic', '2-5', 'box 1', 'all its chords are in G major'],
    ])
    expect(pick(chart('1- 4- 57 1-', minor('A')))).toEqual([
      ['Start', 'A', 'minor-pentatonic', '5-8', 'box 1', 'all its chords are in A minor'],
    ])
  })

  it.each<[string, Key, string, string]>([
    ['17 47 17 57', major('A'), 'blues', 'dominant 7ths on the 1, 4 and 5: a blues'],
    ['17 47', major('E'), 'blues', 'dominant 7ths on the 1 and 4: a blues'],
    ['17 47 17 17 57 47 17 1', major('G'), 'blues', 'dominant 7ths on the 1, 4 and 5: a blues'],
    ['1 b7 4 1', major('D'), 'mixolydian', 'C brings in the b7'],
    ['1 2 1 2', major('C'), 'lydian', 'D brings in the #4'],
    ['1-7 47 1-7 47', minor('A'), 'dorian', 'D7 brings in the 6'],
    ['1- b2 1-', minor('E'), 'phrygian', 'F brings in the b2'],
    ['1 2 5 1', major('C'), 'major-pentatonic', 'most of its chords are in C major'],
    [
      '1 b6 b7 1',
      major('C'),
      'major-pentatonic',
      'the notes of home, C major, through the chords from outside',
    ],
  ])('%s in %j → %s', (text, key, scale, why) => {
    const [s] = sectionScales(chart(text, key))
    expect([s!.scale, s!.why]).toEqual([scale, why])
  })

  it('hears a section that moves to another key, and gives it that key’s scale', () => {
    const places = (text: string, key: Key) =>
      pick(chart(text, key)).map(([n, ...rest]) => [n, ...rest.slice(0, 2), rest[4]])
    // A chorus a whole step up.
    expect(places('[Verse] C F G C C F G C [Chorus] D G A D D G A D', major('D'))).toEqual([
      ['Verse', 'C', 'major-pentatonic', 'all its chords are in C major'],
      ['Chorus', 'D', 'major-pentatonic', 'all its chords are in D major'],
    ])
    // Up a minor 3rd, with the way back at its end.
    expect(places('[Verse] G C D G G Em D D [Chorus] Bb Eb F Bb Bb Gm F D7', major('G'))).toEqual([
      ['Verse', 'G', 'major-pentatonic', 'all its chords are in G major'],
      ['Chorus', 'Bb', 'major-pentatonic', 'most of its chords are in Bb major'],
    ])
    // To the parallel major.
    expect(places('[Verse] Am G F E Am G F E [Chorus] A D E A F#m D E E', minor('A'))).toEqual([
      ['Verse', 'A', 'minor-pentatonic', 'all its chords are in A minor'],
      ['Chorus', 'A', 'major-pentatonic', 'all its chords are in A major'],
    ])
    expect(sectionScales(chart('[A] C F G C [B] D G A D', major('D'))).map((s) => s.key)).toEqual([
      major('C'),
      undefined,
    ])
  })

  it('stays in the song’s key through a borrowed chord or two, a bridge of dominants and a relative chorus', () => {
    const tonics = (text: string, key: Key) => sectionScales(chart(text, key)).map((s) => s.tonic)
    expect(tonics('[A] 1 4 5 1 [B] 1 b6 b7 1', major('C'))).toEqual(['C', 'C'])
    expect(tonics('[A] 1 6- 2- 5 [B] 37 67 27 57', major('Bb'))).toEqual(['Bb', 'Bb'])
    expect(tonics('[Verse] 1- 4- 57 1- [Chorus] b3 b6 b7 b3', minor('A'))).toEqual(['A', 'A'])
  })

  const over = (text: string, key: Key, track: SongTrack): Song => ({
    ...chart(text, key),
    tracks: [track],
  })

  it('listens to the melody', () => {
    const full = over('1 4', major('G'), line(['G4 A4 B4 C5', 'B4 A4 G4 F#4']))
    expect(sectionScales(full)[0]).toMatchObject({ scale: 'major', why: 'the melody uses the 4 and 7' })
    const five = over('1 4', major('G'), line(['G4 A4 B4 D5', 'E5 D5 B4 G4']))
    expect(sectionScales(five)[0]).toMatchObject({ scale: 'major-pentatonic', why: 'the melody stays on it' })
    const blue = over('17 47', major('A'), line(['A4 C5 D5 Eb5', 'E5 D5 C5 A4']))
    expect(sectionScales(blue)[0]).toMatchObject({ scale: 'blues', why: 'the melody stays on it' })
    const harmonic = over('1- 57', minor('A'), line(['A4 B4 C5 E5', 'F5 E5 G#4 A4']))
    expect(sectionScales(harmonic)[0]).toMatchObject({
      scale: 'harmonic-minor',
      why: 'the melody uses the 2, b6 and 7',
    })
  })

  it('looks where the guitar plays in each section', () => {
    const song = over(
      '[Low] 1- b7 [High] 1- b7',
      minor('A'),
      tab(['6/5 6/8 5/5 5/7', '4/5 4/7 3/5 3/7', '1/17 2/17 2/20 1/20', '3/17 3/19 2/17 1/17']),
    )
    expect(sectionScales(song).map((s) => [s.window, s.place])).toEqual([
      [[5, 8], 'box 1'],
      [[17, 20], 'box 1'],
    ])
  })

  it('stays near the section before or after where the guitar rests', () => {
    const rest = '-:4'
    const high = '1/17 2/17 2/20 1/20'
    const song = over('[A] 1- [B] 1- [C] 1-', minor('A'), tab([rest, high, rest]))
    expect(sectionScales(song).map((s) => s.window)).toEqual([
      [17, 20],
      [17, 20],
      [17, 20],
    ])
  })

  it('leaves the bass out of the place, and names plain frets where no box holds the part', () => {
    const bassTuning: Tuning = { id: 'bass', name: 'Bass', strings: ['E1', 'A1', 'D2', 'G2'] }
    const bass = tab(['4/12 4/12 4/12 4/12'], bassTuning)
    const guitar = tab(['6/5 6/8 5/5 5/7'])
    const both = { ...chart('1-', minor('A')), tracks: [bass, guitar] }
    expect(sectionScales(both)[0]!.window).toEqual([5, 8])

    const openG = over('1 1', major('G'), tab(['5/5 4/5 3/5 2/5', '5/7 4/7 3/7 1/5'], TUNINGS['open-g']))
    expect(sectionScales(openG)[0]).toMatchObject({ window: [5, 7], place: 'frets 5 to 7' })
  })

  it('knows the boxes on a 7-string and a half step down', () => {
    const riff = ['6/5 6/8 5/5 5/7']
    const seven = { ...TUNINGS.standard, strings: ['B1', ...TUNINGS.standard.strings] }
    expect(sectionScales(over('1-', minor('A'), tab(riff, seven)))[0]).toMatchObject({ place: 'box 1' })
    const down = over('1-', minor('G#'), tab(riff, TUNINGS['half-step-down']))
    expect(sectionScales(down)[0]).toMatchObject({ window: [5, 8], place: 'box 1' })
  })

  it('counts plain frets from the capo', () => {
    const song = over('1 1', major('A'), tab(['5/5 4/5 3/5 2/5', '5/7 4/7 3/7 1/5'], TUNINGS['open-g'], 2))
    expect(sectionScales(song)[0]).toMatchObject({ window: [5, 7], place: 'frets 3 to 5' })
  })

  it('always gives a scale we have, inside the neck', () => {
    for (const k of MAJOR_KEYS)
      for (const p of PROGRESSIONS)
        for (const s of sectionScales({ ...chart(p.text), key: major(k) })) {
          expect(SCALES).toHaveProperty(s.scale)
          expect(s.window[0]).toBeGreaterThanOrEqual(0)
          expect(s.window[1]).toBeLessThanOrEqual(22)
        }
  })
})
