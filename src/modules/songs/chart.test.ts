import { describe, expect, it } from 'vitest'
import type { Song, SongBar } from '../../theory/song'
import { recount } from '../../theory/song-chart'
import { SONG } from '../../theory/song.fixture'
import {
  chartText,
  finishSong,
  hasChords,
  holds,
  keyName,
  keyWords,
  readChart,
  sureWords,
  tempoWords,
  type Numbering,
} from './chart'

const bar = (...chords: SongBar['chords']): SongBar => ({ time: [4, 4], chords })

describe('a typed chart', () => {
  const minor = { tonic: 'E', mode: 'minor' } as const
  const song = (text: string, numbering: Numbering): Song => ({
    ...SONG,
    key: minor,
    tracks: [],
    text,
    bars: readChart(text, minor, numbering, [4, 4]),
  })
  it('counts a minor key the way the Harmony Lab is set, and always keeps it from its own tonic', () => {
    const own = ['1', 'b6', 'b3', 'b7']
    const degrees = (text: string, n: Numbering) =>
      readChart(text, minor, n, [4, 4]).map((b) => b.chords[0]!.degree)
    expect(degrees('6- 4 1 5', 'relative')).toEqual(own)
    expect(degrees('1- b6 b3 b7', 'tonic')).toEqual(own)
    expect(degrees('Em C G D', 'relative')).toEqual(own)
    expect(degrees('Em C G D', 'tonic')).toEqual(own)
  })
  it('comes back as he typed it, or written out when that text now reads as other chords', () => {
    const typed = song('[Verse] 6-   4 1 5', 'relative')
    expect(chartText(typed, 'relative')).toBe('[Verse] 6-   4 1 5')
    expect(chartText(typed, 'tonic')).toBe('[Verse]\n1- b6 b3 b7')
    expect(chartText(song('Em C', 'tonic'), 'relative')).toBe('Em C')
  })
})

describe('finishSong', () => {
  const bare = { ...SONG, bars: SONG.bars.map((b) => ({ ...b, chords: [] })) }
  it('leaves a song alone whose key fits and whose chords are named', () => {
    expect(finishSong(SONG)).toBe(SONG)
  })
  it('counts from the key it sounds in, and says so', () => {
    const wrong = recount(SONG, { tonic: 'C', mode: 'major' })
    const done = finishSong(wrong)
    expect(done.key).toEqual(SONG.key)
    expect(done.bars).toEqual(SONG.bars)
    expect(done.left).toEqual([
      'It is written in C major but sounds like G major: the numbers count from there.',
    ])
  })
  it('works out the chords of a file that names none, after its own notes on what it left out', () => {
    const done = finishSong({ ...bare, left: ['Lyrics'] })
    expect(hasChords(done)).toBe(true)
    expect(done.left).toEqual(['It names no chords: the ones shown are worked out from its notes.', 'Lyrics'])
  })
})

describe('a song in words', () => {
  it('names its key, tempo and what it holds', () => {
    expect(keyName({ tonic: 'Bb', mode: 'major' })).toBe('B♭ major')
    expect(tempoWords(SONG)).toBe('96 bpm')
    // 90 quarters a minute are 60 dotted quarters, the beat of 6/8.
    expect(tempoWords({ bpm: 90, bars: [{ time: [6, 8], chords: [] }] })).toBe('60 bpm')
    expect(holds(SONG)).toBe('tab and chart')
    expect(holds({ ...SONG, tracks: [] })).toBe('chart')
    const keys = { ...SONG.tracks[0]!, kind: 'other' as const }
    expect(holds({ ...SONG, tracks: [keys], bars: [bar()] })).toBe('notation')
  })
  it('says how sure a key is, of a file only', () => {
    const guess = { key: SONG.key, sure: 0.7 }
    expect(keyWords(SONG, guess)).toBe('G major (fairly sure)')
    expect(keyWords(SONG, { key: { tonic: 'E', mode: 'minor' }, sure: 0.9 })).toBe('G major')
    expect(keyWords({ ...SONG, source: 'typed' }, guess)).toBe('G major')
    expect([0.9, 0.6, 0.5].map(sureWords)).toEqual(['sure', 'fairly sure', 'a guess'])
  })
})
