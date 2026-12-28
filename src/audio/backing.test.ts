import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { PROGRESSIONS } from '../theory/progressions'
import { arrangeBar, bassNote, cells, fitStyle, keysVoicing, tokens } from './backing'
import { STYLES, type StyleId } from './styles'

const pc = (midi: number) => Note.pitchClass(Note.fromMidiSharps(midi))
const C = { root: 'C', quality: 'maj' } as const
const F = { root: 'F', quality: 'maj' } as const
const G = { root: 'G', quality: 'maj' } as const

describe('styles', () => {
  it('has the 8 styles, every pattern one bar long', () => {
    expect(Object.keys(STYLES)).toHaveLength(8)
    for (const [id, s] of Object.entries(STYLES)) {
      const n = s.beats * s.steps
      for (const p of Object.values(s.drums)) expect(cells(p).length, id).toBe(n)
      expect(tokens(s.bass).length, `${id} bass`).toBe(n)
      expect(cells(s.keys.pattern).length, `${id} keys`).toBe(n)
    }
  })

  it('suggests only styles that exist', () => {
    for (const p of PROGRESSIONS) expect(STYLES[p.style as StyleId], p.name).toBeDefined()
  })
})

describe('fitStyle', () => {
  it('leaves a style in its own meter alone', () => {
    expect(fitStyle(STYLES.funk, 4)).toBe(STYLES.funk)
    expect(fitStyle(STYLES.pop68, 2, true)).toBe(STYLES.pop68)
  })

  it('cuts or repeats whole beats, and moves a straight pattern to triplets for a beat in three', () => {
    expect(fitStyle(STYLES.funk, 3).bass).toBe('R _ _ 8 _ _ R _ _ R 5 _')
    expect(fitStyle(STYLES.funk, 5).drums.snare).toBe('....X..g.g..X..g....')
    expect(fitStyle(STYLES.funk, 2, true)).toMatchObject({ beats: 2, steps: 3, bass: 'R _ 8 _ _ R' })
    expect(fitStyle(STYLES.ballad, 3, true)).toMatchObject({ steps: 3, bass: 'R . . . . . 5 . .' })
  })

  it('keeps every pattern of every style whole', () => {
    for (const s of Object.values(STYLES))
      for (const [beats, three] of [[3], [5], [2, true], [4, true]] as [number, boolean?][]) {
        const f = fitStyle(s, beats, three)
        for (const p of Object.values(f.drums)) expect(cells(p)).toHaveLength(beats * f.steps)
        expect(tokens(f.bass)).toHaveLength(beats * f.steps)
        expect(cells(f.keys.pattern)).toHaveLength(beats * f.steps)
      }
  })
})

describe('bass notes', () => {
  it('takes the 3rd, 5th and 7th from the chord itself', () => {
    expect(pc(bassNote('7', { root: 'C', quality: '7' }, C))).toBe('A#')
    expect(pc(bassNote('7', { root: 'C', quality: 'maj7' }, C))).toBe('B')
    expect(pc(bassNote('3', { root: 'C', quality: 'min' }, C))).toBe('D#')
    expect(pc(bassNote('5', { root: 'B', quality: 'dim' }, C))).toBe('F')
  })

  it('sits in the low register, plays a slash bass, and approaches the next root from a half step below', () => {
    expect(bassNote('R', { root: 'E', quality: 'maj' }, C)).toBe(28)
    expect(bassNote('R', { root: 'D#', quality: 'maj' }, C)).toBe(39)
    expect(pc(bassNote('R', { root: 'C', quality: 'maj', bass: 'E' }, C))).toBe('E')
    expect(pc(bassNote('A', C, F))).toBe('E')
    // 1 to 5/7 in G: the line walks up to the slash bass F#, not to the root D.
    expect(pc(bassNote('A', { root: 'G', quality: 'maj' }, { root: 'D', quality: 'maj', bass: 'F#' }))).toBe(
      'F',
    )
    expect(bassNote('L', C, C)).toBe(bassNote('5', C, C) - 12)
  })

  it('never goes under a bass guitar’s low E', () => {
    const roots = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']
    for (const token of ['R', '3', '5', '6', '7', '8', 'L', 'A'])
      for (const quality of ['maj', 'dim', 'aug'] as const)
        for (const root of roots)
          expect(
            bassNote(token, { root, quality }, { root, quality }),
            `${token} ${root}`,
          ).toBeGreaterThanOrEqual(28)
    // The approach to E is the D# above it.
    expect(bassNote('A', C, { root: 'E', quality: 'maj' })).toBe(39)
  })
})

describe('keys voicing', () => {
  it('starts near middle C and moves each chord the least', () => {
    const c = keysVoicing(C, [])
    expect(c).toEqual([60, 64, 67])
    expect(keysVoicing(F, c)).toEqual([60, 65, 69])
  })

  it('keeps big chords to four notes, dropping the optional 5th first', () => {
    const v = keysVoicing({ root: 'G', quality: '13' }, [])
    expect(v).toHaveLength(4)
    expect(v.map(pc).sort()).toEqual(['B', 'E', 'F', 'G'])
    for (const m of v) expect(m >= 50 && m <= 80).toBe(true)
  })
})

describe('arrangeBar', () => {
  it('splits a bar between two chords and re-voices the held pad', () => {
    const { events } = arrangeBar(STYLES.pop, [C, G], F, [])
    const bass = events.filter((e) => e.part === 'bass')
    expect(bass.filter((e) => e.at < 2).every((e) => pc(e.notes![0]!) === 'C')).toBe(true)
    expect(pc(bass.find((e) => e.at === 2)!.notes![0]!)).toBe('G')
    expect(pc(bass.at(-1)!.notes![0]!)).toBe('E')
    const keys = events.filter((e) => e.part === 'keys')
    expect(keys.map((e) => e.at)).toEqual([0, 2])
    expect(keys[1]!.notes!.map(pc).sort()).toEqual(['B', 'D', 'G'])
  })

  it('swings the off steps and keeps every event inside the bar', () => {
    for (const [id, s] of Object.entries(STYLES)) {
      const { events } = arrangeBar(s, [C], F, [])
      for (const e of events) {
        expect(e.at, id).toBeGreaterThanOrEqual(0)
        expect(e.at + e.dur, id).toBeLessThanOrEqual(s.beats + 1e-9)
      }
    }
    const hats = arrangeBar(STYLES.neoSoul, [C], C, []).events.filter((e) => e.part === 'hat')
    expect(hats.some((e) => e.at % 0.25 !== 0)).toBe(true)
  })
})
