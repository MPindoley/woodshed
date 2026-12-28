import { describe, expect, it } from 'vitest'
import { TUNINGS } from '../../theory/fretboard'
import { QUARTER, type SongBeat, type SongNote, type SongTrack } from '../../theory/song'
import { clefOf, headsOf, placeOn, signatureFor, writeBends, type Clef } from './staff'

const guitar: Clef = { sign: 'treble', up: 1 }
const n = (note: string, midi: number, patch: Partial<SongNote> = {}): SongNote => ({
  string: 1,
  fret: 5,
  midi,
  note,
  degree: '1',
  tech: [],
  ...patch,
})
const beat = (at: number, notes: SongNote[], patch: Partial<SongBeat> = {}): SongBeat => ({
  at: at * QUARTER,
  dur: QUARTER,
  value: 4,
  dots: 0,
  voice: 0,
  notes,
  ...patch,
})
const track = (patch: Partial<SongTrack>): SongTrack => ({ name: 't', kind: 'strings', bars: [], ...patch })
const signs = (beats: SongBeat[], clef: Clef, key: readonly string[]) =>
  [...headsOf(beats, clef, key).values()].map((heads) => heads.map((h) => h.sign ?? '').join(' '))

describe('clefOf', () => {
  it('writes a guitar in treble and a bass in bass clef, both an octave up', () => {
    expect(clefOf(track({ tuning: TUNINGS.standard }))).toEqual(guitar)
    const bass = { id: 'b', name: 'b', strings: ['B0', 'E1', 'A1', 'D2', 'G2'] }
    expect(clefOf(track({ tuning: bass }))).toEqual({ sign: 'bass', up: 1 })
  })
  it('writes other parts where they sound, and drums on their own staff', () => {
    expect(clefOf(track({ kind: 'other', bars: [[beat(0, [n('C', 72)])]] }))).toEqual({
      sign: 'treble',
      up: 0,
    })
    expect(clefOf(track({ kind: 'other', bars: [[beat(0, [n('C', 48)])]] }))).toEqual({ sign: 'bass', up: 0 })
    expect(clefOf(track({ kind: 'drums' })).sign).toBe('percussion')
  })
})

describe('signatureFor', () => {
  it('gives a minor key its relative major’s signature', () => {
    expect(signatureFor({ tonic: 'A', mode: 'major' })).toEqual({ name: 'A', signs: ['F#', 'C#', 'G#'] })
    expect(signatureFor({ tonic: 'G', mode: 'minor' })).toEqual({ name: 'Bb', signs: ['Bb', 'Eb'] })
  })
  it('writes a key it can’t sign with accidentals alone', () => {
    expect(signatureFor({ tonic: 'Db', mode: 'minor' })).toEqual({ name: 'C', signs: [] })
  })
})

describe('placeOn', () => {
  it('finds the line: open high E is the top space, low E three ledger lines down', () => {
    expect(placeOn(guitar, { note: 'E', midi: 64 })).toMatchObject({ key: 'e/5', line: 4.5 })
    expect(placeOn(guitar, { note: 'E', midi: 40 })).toMatchObject({ key: 'e/3', line: -2.5 })
    expect(placeOn({ sign: 'bass', up: 1 }, { note: 'E', midi: 28 })).toMatchObject({ key: 'e/2', line: 0 })
    expect(placeOn({ sign: 'treble', up: 0 }, { note: 'B', midi: 71 }).line).toBe(3)
  })
})

describe('headsOf', () => {
  it('prints an accidental once a bar, and a natural to take it back', () => {
    const bar = [n('F#', 66), n('F', 65), n('F', 65), n('F#', 66)].map((x, i) => beat(i, [x]))
    expect(signs(bar, guitar, [])).toEqual(['#', 'n', '', '#'])
    expect(signs(bar, guitar, ['F#'])).toEqual(['', 'n', '', '#'])
  })
  it('counts each octave alone and leaves a tied note bare', () => {
    const bar = [beat(0, [n('Bb', 58, { tied: true })]), beat(1, [n('Bb', 70)]), beat(2, [n('Bb', 58)])]
    expect(signs(bar, guitar, [])).toEqual(['', 'b', 'b'])
  })
  it('orders a chord low to high, crosses a mute, and sets drums on their lines', () => {
    const [chord] = headsOf(
      [beat(0, [n('E', 64), n('C', 60), n('G', 55, { tech: ['mute'] })])],
      guitar,
      [],
    ).values()
    expect(chord!.map((h) => h.key)).toEqual(['g/4/x', 'c/5', 'e/5'])
    const kit = [beat(0, [n('C', 42), n('C', 36), n('C', 38)])]
    const [drums] = headsOf(kit, { sign: 'percussion', up: 0 }, []).values()
    expect(drums!.map((h) => [h.key, h.line])).toEqual([
      ['f/4', 1.5],
      ['c/5', 3.5],
      ['g/5/x', 5.5],
    ])
  })
})

describe('writeBends', () => {
  const key = { tonic: 'A', mode: 'minor' } as const
  it('writes the pitch a bend reaches, after the fretted one', () => {
    const [b] = writeBends([beat(0, [n('D', 62, { bend: 2, tech: ['bend'] })])], key)
    expect(b!.notes[0]).toMatchObject({ note: 'E', midi: 64, degree: '5', grace: { note: 'D', midi: 62 } })
  })
  it('gives a release the second half', () => {
    const [up, down] = writeBends(
      [beat(1, [n('D', 62, { bend: 2, tech: ['bend', 'release', 'vibrato'] })])],
      key,
    )
    expect(up).toMatchObject({ at: 960, dur: 480, value: 8, notes: [{ note: 'E', tech: ['pull'] }] })
    expect(down).toMatchObject({ at: 1440, dur: 480, value: 8, notes: [{ note: 'D', tech: ['vibrato'] }] })
  })
  it('leaves plain notes and quarter tones alone', () => {
    const plain = [beat(0, [n('D', 62)]), beat(1, [n('D', 62, { bend: 0.5, tech: ['bend'] })])]
    expect(writeBends(plain, key)).toEqual(plain)
  })
})
