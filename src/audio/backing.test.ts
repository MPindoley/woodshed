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
    expect(fitStyle(STYLES.funk, 5).drums.snare).toBe('....X..g.g..X..g....')
    expect(fitStyle(STYLES.funk, 2, true)).toMatchObject({ beats: 2, steps: 3, bass: 'R _ 8 _ _ R' })
    // 7/8 is four beats, the last one cut short: 2 + 2 + 3 eighths.
    expect(fitStyle(STYLES.pop, 4)).toBe(STYLES.pop)
  })

  it('is a waltz in three: the bass and the kick on 1, the backbeat on 2 and 3', () => {
    expect(fitStyle(STYLES.pop, 3)).toMatchObject({
      drums: { kick: 'X.....', snare: '..X.X.', hat: 'xgxgxg' },
      bass: 'R R R R R R',
      keys: { pattern: 'H.....' },
    })
    expect(fitStyle(STYLES.country, 3)).toMatchObject({
      drums: { kick: 'X.....', snare: 'g.XgXg' },
      bass: 'R . . . . .',
      keys: { pattern: '..x.x.' },
    })
    expect(fitStyle(STYLES.shuffle, 3)).toMatchObject({
      drums: { kick: 'X........', snare: '...X..X..' },
      bass: 'R . 3 5 . 6 5 . 6',
      keys: { pattern: '...x.xx.x' },
    })
    // 9/8, a beat in three.
    expect(fitStyle(STYLES.ballad, 3, true)).toMatchObject({
      steps: 3,
      drums: { kick: 'X........', rim: '...x..x..' },
      bass: 'R . . . . . . . .',
    })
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

  const played = (events: ReturnType<typeof arrangeBar>['events'], part: 'bass' | 'keys') =>
    events
      .filter((e) => e.part === part)
      .map((e) => `${+(e.at + 1).toFixed(2)}${part === 'bass' ? ` ${pc(e.notes![0]!)}` : ''}`)

  it('gives the bass the new chord’s root where a split bar changes: 2- 5 in the styles that walk or rest there', () => {
    const Dm = { root: 'D', quality: 'min' } as const
    const bass = (id: StyleId) => played(arrangeBar(STYLES[id], [Dm, G], C, []).events, 'bass')
    expect(bass('ballad')).toEqual(['1 D', '3 G'])
    expect(bass('country')).toEqual(['1 D', '3 G'])
    expect(bass('shuffle')).toEqual(['1 D', '1.67 F', '2 A', '2.67 B', '3 G', '3.67 E', '4 D', '4.67 B'])
    expect(bass('slowBlues')).toEqual(['1 D', '2 F', '2.67 A', '3 G', '4 F', '4.67 B'])
    expect(bass('neoSoul')[3]).toBe('3 G')
    expect(bass('funk').filter((x) => x.startsWith('3'))).toEqual(['3 G', '3.25 G', '3.5 D'])
  })

  it('strikes a chord that comes where the pattern rests: 6- 2- 5 of a neo-soul bar', () => {
    const Am = { root: 'A', quality: 'min' } as const
    const Dm = { root: 'D', quality: 'min' } as const
    const { events } = arrangeBar(STYLES.neoSoul, [Am, Dm, G], C, [], [0, 2, 3])
    expect(played(events, 'keys')).toEqual(['1', '3', '3.5', '4'])
    expect(played(events, 'bass')).toEqual([
      '1 A',
      '1.82 E',
      '2.5 A',
      '3 D',
      '3.83 A',
      '4 G',
      '4.33 B',
      '4.83 B',
    ])
  })

  it('gives every chord its root on the change and the keys a hit, in every style and meter', () => {
    const chords = [C, F, G, { root: 'A', quality: 'min' }, { root: 'E', quality: 'm7' }] as const
    for (const [id, own] of Object.entries(STYLES))
      for (const beats of [2, 3, 4, 5])
        for (const three of [false, true])
          for (let change = 1; change < beats; change++) {
            const style = fitStyle(own, beats, three)
            for (const starts of [[0, change], Array.from({ length: beats }, (_, i) => i), [change]]) {
              const bar = starts.map((_, i) => chords[i]!)
              const { events } = arrangeBar(style, bar, C, [], starts)
              starts.forEach((from, i) => {
                const where = `${id} ${beats} ${three ? 'in threes' : ''} chord ${i + 1} of ${starts.join()}`
                const to = starts[i + 1] ?? beats
                const first = events.find((e) => e.part === 'bass' && e.at >= from - 1e-6 && e.at < to - 1e-6)
                expect(first?.at, where).toBeCloseTo(from)
                expect(pc(first!.notes![0]!), where).toBe(bar[i]!.root)
                const keys = events.filter(
                  (e) => e.part === 'keys' && e.at >= from - 1e-6 && e.at < to - 1e-6,
                )
                expect(keys.length, where).toBeGreaterThan(0)
              })
            }
          }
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
