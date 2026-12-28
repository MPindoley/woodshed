import { describe, expect, it } from 'vitest'
import type { SongBar } from '../../theory/song'
import { SONG } from '../../theory/song.fixture'
import { countFrom, holds, keyName, sureWords, tempoWords } from './chart'

const bar = (...chords: SongBar['chords']): SongBar => ({ time: [4, 4], chords })

describe('countFrom', () => {
  it('numbers the same chords from another tonic, keeping where and how they are struck', () => {
    const bars = [
      bar({ degree: '6', quality: 'min', at: 0 }),
      bar({ degree: '4', quality: 'maj', at: 0, hit: 'hold' }),
      { ...bar({ degree: '1', quality: 'maj', bass: '3', at: 1920, hit: 'push' }), section: 'Verse' },
    ]
    const counted = [
      bar({ degree: '1', quality: 'min', at: 0 }),
      bar({ degree: 'b6', quality: 'maj', at: 0, hit: 'hold' }),
      { ...bar({ degree: 'b3', quality: 'maj', bass: '5', at: 1920, hit: 'push' }), section: 'Verse' },
    ]
    expect(countFrom(bars, 'G', 'E')).toEqual(counted)
    expect(countFrom(counted, 'E', 'G')).toEqual(bars)
    expect(countFrom(bars, 'G', 'G')).toBe(bars)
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
  it('says how sure a key is', () => {
    expect([0.9, 0.6, 0.3].map(sureWords)).toEqual(['sure', 'fairly sure', 'a guess'])
  })
})
