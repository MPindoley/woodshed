import * as alphaTab from '@coderline/alphatab/core'
import { describe, expect, it } from 'vitest'
import { midiAt } from '../../../theory/fretboard'
import { barTicks, playOrder, type Song, type SongBeat, type SongNote } from '../../../theory/song'
import { songFromScore } from './from-score'

// Every tune here is written for the test. Strings in alphaTex are `fret.string`, 1 the highest, and frets count from
// the capo.
const { ScoreLoader } = alphaTab.importer
const loads = {
  'as written': (tex: string) => ScoreLoader.loadAlphaTex(tex),
  'through a .gp file': (tex: string) =>
    ScoreLoader.loadScoreFromBytes(new alphaTab.exporter.Gp7Exporter().export(ScoreLoader.loadAlphaTex(tex))),
}

const beats = (song: Song, bar: number, track = 0) => song.tracks[track]!.bars[bar]!
const notes = (song: Song, bar: number, track = 0) => beats(song, bar, track).flatMap((b) => b.notes)
/** [at, dur, value] of each beat. */
const times = (list: readonly SongBeat[]) => list.map((b) => [b.at, b.dur, b.value])
/** string:fret, with its marks. */
const tab = (n: SongNote) =>
  `${n.string}:${n.fret}${n.tied ? ' tied' : ''}${n.tech.map((t) => ` ${t}`).join('')}${n.bend ? ` ${n.bend}` : ''}`
const names = (song: Song) =>
  song.bars.map((b) =>
    b.silent ? 'NC' : b.chords.map((c) => `${c.degree}${c.quality}${c.bass ? `/${c.bass}` : ''}@${c.at}`),
  )

describe.each(Object.entries(loads))('songFromScore, %s', (_, load) => {
  const read = (tex: string, file = 'My tune.gp') => songFromScore(load(tex), file)

  it('names the song, or takes the file’s name', () => {
    const song = read('\\title "  Two   rooms " \\tempo 96 . \\ks G 3.6.1 | r.1')
    expect(song).toMatchObject({ title: 'Two rooms', source: 'file', bpm: 96 })
    expect(song.id).toMatch(/^song-[0-9a-f-]{36}$/)
    expect(song.left).toBeUndefined()
    expect(read('. 3.6.1').title).toBe('My tune')
    expect(read(`\\title "${'x'.repeat(300)}" . 3.6.1`).title).toHaveLength(120)
  })

  it('reads the key from its signature, major or minor', () => {
    expect(read('. \\ks G 3.6.1').key).toEqual({ tonic: 'G', mode: 'major' })
    expect(read('. \\ks Eb 3.6.1').key).toEqual({ tonic: 'Eb', mode: 'major' })
    expect(read('. \\ks Eminor 3.6.1').key).toEqual({ tonic: 'E', mode: 'minor' })
    expect(read('. \\ks Bbminor 3.6.1').key).toEqual({ tonic: 'Bb', mode: 'minor' })
  })

  it('places notes on our strings, spelled and counted from the key', () => {
    const song = read('. \\ks F :4 1.6 1.5 0.4 1.2')
    expect(notes(song, 0)).toEqual([
      { string: 6, fret: 1, midi: 41, note: 'F', degree: '1', tech: [] },
      { string: 5, fret: 1, midi: 46, note: 'Bb', degree: '4', tech: [] },
      { string: 4, fret: 0, midi: 50, note: 'D', degree: '6', tech: [] },
      { string: 2, fret: 1, midi: 60, note: 'C', degree: '5', tech: [] },
    ])
    expect(song.tracks[0]).toMatchObject({ kind: 'strings', capo: 0, tuning: { id: 'standard' } })
    expect(notes(read('. \\ks Eminor :4 3.6 0.4 2.4 4.4'), 0).map((n) => `${n.note} ${n.degree}`)).toEqual([
      'G b3',
      'D b7',
      'E 1',
      'F# 2',
    ])
  })

  it('counts frets from the nut and keeps what sounds, with a capo and on a harmonic', () => {
    const song = read('. \\track "G" \\staff \\capo 2 :4 0.6 3.2 12.1{nh} 5.1')
    expect(song.tracks[0]!.capo).toBe(2)
    expect(notes(song, 0).map((n) => [n.string, n.fret, n.midi])).toEqual([
      [6, 2, 42],
      [2, 5, 64],
      [1, 14, 78],
      [1, 7, 71],
    ])
  })

  it('reads a 7-string, a 5-string bass and a tuning of its own', () => {
    const song = read(`.
      \\track "Seven" \\staff \\tuning E4 B3 G3 D3 A2 E2 B1 :4 0.7 2.7 0.6 0.1
      \\track "Bass" \\staff \\tuning G2 D2 A1 E1 B0 :2 0.5 3.4
      \\track "Low" \\staff \\tuning D4 A3 F3 C3 G2 C2 :1 (0.6 0.5 0.4)
      \\track "Drop" \\staff \\tuning E4 B3 G3 D3 A2 D2 :1 0.6`)
    expect(song.tracks.map((t) => t.tuning!.strings.join(' '))).toEqual([
      'B1 E2 A2 D3 G3 B3 E4',
      'B0 E1 A1 D2 G2',
      'C2 G2 C3 F3 A3 D4',
      'D2 A2 D3 G3 B3 E4',
    ])
    expect(song.tracks[3]!.tuning!.id).toBe('drop-d')
    expect(notes(song, 0).map(tab)).toEqual(['7:0', '7:2', '6:0', '1:0'])
    expect(notes(song, 0, 1).map((n) => [n.string, n.fret, n.midi])).toEqual([
      [5, 0, 23],
      [4, 3, 31],
    ])
    for (const t of song.tracks)
      for (const n of t.bars[0]!.flatMap((b) => b.notes))
        expect(midiAt(t.tuning!, n.string, n.fret)).toBe(n.midi)
  })

  it('keeps written values: dots, tuplets, rests, 32nds', () => {
    const song = read(
      '. :4 0.1{d} :8 1.1 :8 0.1{tu 3} r{tu 3} 1.1{tu 3} :16 0.1 1.1 :32 0.1 1.1 0.1 1.1 | r.1',
    )
    expect(times(beats(song, 0))).toEqual([
      [0, 1440, 4],
      [1440, 480, 8],
      [1920, 320, 8],
      [2240, 320, 8],
      [2560, 320, 8],
      [2880, 240, 16],
      [3120, 240, 16],
      [3360, 120, 32],
      [3480, 120, 32],
      [3600, 120, 32],
      [3720, 120, 32],
    ])
    expect(beats(song, 0).map((b) => b.dots)).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    expect(beats(song, 0)[3]).toMatchObject({ tuplet: [3, 2], notes: [] })
  })

  it('loses no time on a tuplet that doesn’t divide: seven 16ths in a beat', () => {
    const song = read(`. :16 ${'0.1{tu 7} '.repeat(14)} :2 0.1`)
    const bar = beats(song, 0)
    expect(bar.slice(1).every((b, i) => b.at === bar[i]!.at + bar[i]!.dur)).toBe(true)
    expect(bar[7]!.at).toBe(960)
    expect(bar.at(-1)).toMatchObject({ at: 1920, dur: 1920 })
  })

  it('reads two voices', () => {
    const song = read('. \\track "G" \\staff \\voice :4 0.1 1.1 3.1 0.1 \\voice :2 3.6 0.6')
    expect(beats(song, 0).map((b) => [b.at, b.voice, b.dur])).toEqual([
      [0, 0, 960],
      [0, 1, 1920],
      [960, 0, 960],
      [1920, 0, 960],
      [1920, 1, 1920],
      [2880, 0, 960],
    ])
  })

  it('reads the marks: hammer, pull, slides, bends, vibrato, dead notes, strokes', () => {
    const song = read(`. :8 5.3{h} 7.3{h} 5.3 5.3{sl} 7.3{ss} 5.3 x.2 5.2{v}
      | :4 7.3{b (0 4)} 7.3{b (0 4 0)} 7.3{b (4 4)} 7.3{b (0 1)}
      | :4 (0.3 0.2 0.1){bd} (0.3 0.2 0.1){bu} 0.1{sd} 0.1{su}`)
    expect(notes(song, 0).map(tab)).toEqual([
      '3:5 hammer',
      '3:7 pull',
      '3:5',
      '3:5 slide-up',
      '3:7 slide-down',
      '3:5',
      '2:0 mute',
      '2:5 vibrato',
    ])
    expect(notes(song, 1).map(tab)).toEqual([
      '3:7 bend 2',
      '3:7 bend release 2',
      '3:7 bend 2',
      '3:7 bend 0.5',
    ])
    expect(beats(song, 2).map((b) => b.stroke)).toEqual(['down', 'up', 'down', 'up'])
  })

  it('ties notes, over a bar line and through a held bend', () => {
    const song = read('. :2 3.2 5.3{b (0 4)} | :2 -.3{b (4 4)} -.3{b (4 0)} | :1 -.3')
    expect([0, 1, 2].flatMap((b) => notes(song, b).map(tab))).toEqual([
      '2:3',
      '3:5 bend 2',
      '3:5 tied',
      '3:5 tied release 2',
      '3:5 tied',
    ])
  })

  it('gives a grace note a short place of its own', () => {
    // Before the beat it takes from the note before; at the start of a bar there is none, so from its own.
    const song = read('. :4 5.3 5.3{gr h} 7.3 r r | :4 5.3{gr} 7.3{gr} 8.3 r r r | :4 r 5.3{gr ob} 7.3 r r')
    expect(times(beats(song, 0)).slice(0, 3)).toEqual([
      [0, 840, 4],
      [840, 120, 32],
      [960, 960, 4],
    ])
    expect(notes(song, 0).map(tab)).toEqual(['3:5', '3:5 hammer', '3:7'])
    expect(times(beats(song, 1)).slice(0, 4)).toEqual([
      [0, 60, 64],
      [60, 60, 64],
      [120, 840, 4],
      [960, 960, 4],
    ])
    expect(times(beats(song, 2)).slice(0, 3)).toEqual([
      [0, 960, 4],
      [960, 120, 32],
      [1080, 840, 4],
    ])
  })

  it('plays swung 8ths as they sound, and keeps them written straight', () => {
    const song = read('. \\tf triplet8th :8 0.1 1.1 :4 0.1 :8 0.1{tu 3} 1.1{tu 3} 0.1{tu 3} :8 0.1 r')
    expect(times(beats(song, 0))).toEqual([
      [0, 640, 8],
      [640, 320, 8],
      [960, 960, 4],
      [1920, 320, 8],
      [2240, 320, 8],
      [2560, 320, 8],
      [2880, 640, 8],
      [3520, 320, 8],
    ])
  })

  it('still swings after a tuplet that doesn’t divide', () => {
    const song = read(`. \\tf triplet8th :16 ${'0.1{tu 7} '.repeat(21)} :8 0.1 0.1`)
    expect(times(beats(song, 0)).slice(-2)).toEqual([
      [2880, 640, 8],
      [3520, 320, 8],
    ])
  })

  it('reads drums as General MIDI numbers', () => {
    const song = read('. \\track "Kit" \\instrument percussion :4 36 (42 38) 46 49')
    expect(song.tracks[0]).toMatchObject({ name: 'Kit', kind: 'drums' })
    expect(song.tracks[0]).not.toHaveProperty('tuning')
    expect(beats(song, 0).map((b) => b.notes.map((n) => [n.string, n.midi]))).toEqual([
      [[0, 36]],
      [
        [0, 42],
        [0, 38],
      ],
      [[0, 46]],
      [[0, 49]],
    ])
  })

  it('reads a track without strings, both its staves', () => {
    const song = read(
      '. \\track "Keys" \\instrument piano \\staff{score} \\tuning piano :2 C4 E4 \\staff{score} \\tuning piano :1 C3',
    )
    expect(song.tracks[0]).toMatchObject({ kind: 'other' })
    expect(beats(song, 0).map((b) => [b.at, b.voice, b.notes[0]!.midi, b.notes[0]!.string])).toEqual([
      [0, 0, 60, 0],
      [0, 1, 48, 0],
      [1920, 0, 64, 0],
    ])
  })

  it('keeps a guitar’s tab when only its notation is shown', () => {
    const song = read('. \\track "Guitar" \\instrument 27 \\staff{score} \\tuning E4 B3 G3 D3 A2 E2 :1 5.3')
    expect(song.tracks[0]!.kind).toBe('strings')
    expect(notes(song, 0).map(tab)).toEqual(['3:5'])
  })

  it('reads sections, repeats, endings and meters', () => {
    const song = read(`. \\section "Verse" \\ro 0.1.1 | \\ae 1 \\rc 2 0.1.1 | \\ae 2 0.1.1
      | \\section "A" "Chorus" \\ts 6 8 \\ro \\rc 3 :4 0.1{d} 0.1{d} | \\ts 7 8 :8 0.1 0.1 0.1 0.1 0.1 0.1 0.1`)
    expect(song.bars).toEqual([
      { time: [4, 4], section: 'Verse', open: true, chords: [] },
      { time: [4, 4], endings: [1], close: 2, chords: [] },
      { time: [4, 4], endings: [2], chords: [] },
      { time: [6, 8], section: 'Chorus', open: true, close: 3, chords: [] },
      { time: [7, 8], chords: [] },
    ])
    expect(playOrder(song.bars)).toEqual([0, 1, 0, 2, 3, 3, 3, 4])
  })

  it('plays every ending, however its signs count', () => {
    // Three endings whose signs say "twice", and one two bars long that is marked on its first bar.
    const three = read('. \\ro 0.1.1 | \\ae 1 \\rc 2 0.1.1 | \\ae 2 \\rc 2 0.1.1 | \\ae 3 0.1.1 | 0.1.1')
    expect(playOrder(three.bars)).toEqual([0, 1, 0, 2, 0, 3, 4])
    const long = read('. \\ro 0.1.1 | \\ae 1 0.1.1 | \\rc 2 0.1.1 | \\ae 2 0.1.1 | 0.1.1')
    expect(playOrder(long.bars)).toEqual([0, 1, 2, 0, 3, 4])
    // Only the last ending has a sign, as some programs write it.
    const last = read('. \\ro 0.1.1 | \\ae 1 0.1.1 | \\ae 2 \\rc 2 0.1.1 | 0.1.1')
    expect(playOrder(last.bars)).toEqual([0, 1, 0, 2, 3])
    // An ending without a repeat is a slip of the pen, not a bar to skip.
    expect(playOrder(read('. 0.1.1 | \\ae 2 0.1.1 | 0.1.1').bars)).toEqual([0, 1, 2])
  })

  it('fills a pickup up from the front', () => {
    const song = read('. \\ac \\ts 4 4 :4 3.2{ch "G"} | 0.1.1')
    expect(song.bars[0]!.time).toEqual([4, 4])
    expect(beats(song, 0)).toMatchObject([
      { at: 0, dur: 1920, value: 2, notes: [] },
      { at: 1920, dur: 960, value: 4, notes: [] },
      { at: 2880, dur: 960, value: 4, notes: [{ string: 2, fret: 3 }] },
    ])
    expect(song.bars[0]!.chords).toMatchObject([{ at: 2880 }])
  })

  it('follows the tempo', () => {
    const song = read('\\tempo 100 . 0.1.1 | \\tempo 80 0.1.1 | 0.1.1 | \\tempo (120 "" 0.5) 0.1.1 | 0.1.1')
    expect([song.bpm, ...song.bars.map((b) => b.bpm)]).toEqual([
      100,
      undefined,
      80,
      undefined,
      undefined,
      120,
    ])
    expect(song.left).toEqual(['Tempo changes in the middle of a bar: they come at the next bar line.'])
  })

  it('numbers the chords from the key, one a place over all tracks', () => {
    const song =
      read(`. \\track "A" \\ks G :4 0.1{ch "G"} 0.1 0.1{ch "G"} 0.1{ch "D/F#"} | :1 0.1 | :2 0.1{ch "Em7"} 0.1
      | :1 0.1{ch "A5"} | :1 0.1{ch "Am6"}
      \\track "B" \\ks G :2 0.1{ch "G"} 0.1{ch "C"} | :1 0.1{ch "F"} | :2 0.1{ch "C"} 0.1{ch "D7"} | :1 0.1 | :1 0.1`)
    expect(names(song)).toEqual([
      ['1maj@0', '5maj/7@2880'],
      ['b7maj@0'],
      ['6m7@0', '57@1920'],
      [],
      ['2min@0'],
    ])
    expect(song.left).toEqual([
      'Some chords are played simpler than written: Am6.',
      'Chord names the app can’t read: A5.',
    ])
  })

  it('rests the band from N.C. to the next chord', () => {
    const song = read(
      '. :1 0.1{ch "C"} | :1 0.1{ch "N.C."} | :1 0.1 | :2 0.1 0.1{ch "G"} | :2 0.1 0.1{ch "NC"} | :1 0.1',
    )
    expect(names(song)).toEqual([['1maj@0'], 'NC', 'NC', ['5maj@1920'], [], 'NC'])
  })

  it('says what it leaves out, once each', () => {
    const song =
      read(`. \\jump Segno 0.1.1 | :2 0.1{tb (0 -4 0)} 0.1{tb (0 -4 0)} | :2 5.1{tr 7 16} 0.1{tp 16}
      | \\jump DalSegno 0.1.1`)
    expect(song.left).toEqual([
      'Jumps like D.S. and Coda: the song plays straight through.',
      'Whammy bar moves: the notes stay where they are.',
      'Trills and tremolo picking: the note is played once.',
    ])
  })

  it('fills every bar of every voice, in order', () => {
    const song =
      read(`\\tempo 96 . \\track "Guitar" \\ks G \\ts 4 4 :4 0.3 5.2{gr} 3.2 3.2 3.1 | :8 0.3 1.2{h} 3.2 1.2 :4 0.1 1.2
      | \\ts 3 4 :4 2.4 :8 0.3{tu 3} 1.2{tu 3} 0.1{tu 3} r.4 \\track "Bass" \\staff \\tuning G2 D2 A1 E1 :2 3.4 3.4 | 3.3 3.3 | :2 0.4{d}`)
    song.tracks.forEach((t) =>
      t.bars.forEach((list, i) => {
        let at = 0
        for (const b of list) {
          expect(b.at).toBe(at)
          at += b.dur
        }
        expect(at).toBe(barTicks(song.bars[i]!))
      }),
    )
  })
})

describe('songFromScore, on scores only some files hold', () => {
  const read = (tex: string) => songFromScore(ScoreLoader.loadAlphaTex(tex), '')

  it('plays a bar split around a repeat sign in time, each part as long as what it holds', () => {
    const song = read(`. \\ts 4 4 :1 0.1 | \\ac :4 0.1 0.1 0.1 | \\ac \\ro :8 0.1 0.1 | :1 0.1`)
    expect(song.bars.map((b) => b.time)).toEqual([
      [4, 4],
      [3, 4],
      [1, 4],
      [4, 4],
    ])
    expect(times(beats(song, 1))[0]).toEqual([0, 960, 4])
  })

  it('takes the key from a part written as it sounds, before a horn’s', () => {
    const song = read(`. \\track "Horn" \\instrument trumpet \\staff{score} \\displaytranspose 2 \\ks A :1 A4
      \\track "Guitar" \\ks G :1 3.6`)
    expect(song.key.tonic).toBe('G')
  })

  it('tunes a transposed part as it sounds, so its frets still match', () => {
    const song = read('. \\track "Low guitar" \\staff \\transpose -2 :1 3.6')
    expect(song.tracks[0]!.tuning!.strings.join(' ')).toBe('D2 G2 C3 F3 A3 D4')
    expect(notes(song, 0).map((n) => [n.string, n.fret, n.midi])).toEqual([[6, 3, 41]])
  })
})
