import { describe, expect, it } from 'vitest'
import { addDays } from '../../practice/calendar'
import { todayRoutine } from '../../practice/routine'
import { barsOf, chartOf } from '../../practice/take.fixture'
import type { Take, TakeFrame } from '../../practice/take'
import { TUNINGS } from '../../theory/fretboard'
import { MAJOR_KEYS } from '../../theory/scales'
import { STRING_SETS } from '../../theory/triads'
import { chart } from '../../theory/voicings'
import { bluesShells, climbShape, comeBack, drawTriads, formCheck, SILENT } from './band'

const lowest = (notes: { fret: number }[]) => Math.min(...notes.map((n) => n.fret))
/** Seven rolls from a small seeded generator, so a failure repeats. */
const rolls = (seed: number) =>
  Array.from({ length: 7 }, (_, i) => {
    const x = Math.sin(seed * 97 + i * 13.7) * 43758.5453
    return x - Math.floor(x)
  })

describe('1.2: the drill', () => {
  it('climbs the string set and the inversion Today’s own climb has that day', () => {
    for (let day = 0; day < 24; day++) {
      const { set, inversion } = todayRoutine(addDays('2026-12-07', day), 40)
      expect(climbShape(day)).toEqual({ set, inversion })
    }
  })
})

describe('1.2: the key’s triads drawn at random', () => {
  it('asks for the seven chords of the key in order', () => {
    expect(drawTriads('G', rolls(1)).map((s) => s.symbol)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F#dim'])
    expect(drawTriads('G', rolls(1)).map((s) => s.number)).toEqual(['1', '2-', '3-', '4', '5', '6-', '7°'])
  })

  it('fits every chord on the neck above the capo, and no chord over 7 frets from the one before', () => {
    MAJOR_KEYS.forEach((key, i) => {
      const capo = i % 10 // every capo the neck offers
      for (let seed = 0; seed < 8; seed++) {
        const run = drawTriads(key, rolls(seed), { capo })
        expect(run).toHaveLength(7)
        run.forEach((s, k) => {
          for (const n of s.notes) expect(n.fret >= capo && n.fret <= 22).toBe(true)
          if (k) expect(Math.abs(lowest(s.notes) - lowest(run[k - 1]!.notes))).toBeLessThanOrEqual(7)
        })
      }
    })
  })

  it('draws every string set and every inversion, from the rolls alone', () => {
    const all = Array.from({ length: 30 }, (_, seed) => drawTriads('C', rolls(seed))).flat()
    const sets = new Set(all.map((s) => s.notes.map((n) => n.string).join('-')))
    expect([...sets].sort()).toEqual(Object.keys(STRING_SETS).sort())
    expect(new Set(all.map((s) => s.notes[0]!.degree.replace(/^b/, '')))).toEqual(new Set(['1', '3', '5']))
    expect(drawTriads('C', rolls(4))).toEqual(drawTriads('C', rolls(4)))
  })
})

describe('2.2: back in on beat 1 of bar 9', () => {
  // Bar 5 at 20 s, bar 9 at 28 s, a beat of half a second.
  const back = (...attacks: number[]) => comeBack(attacks, 20, 28, 0.5)

  it('takes the hit nearest beat 1, within 120 ms of it', () => {
    expect(back(21, 27.8, 28.03)).toEqual({ ms: 30, on: true, played: true })
    expect(back(21, 27.89)).toEqual({ ms: -110, on: true, played: true })
    expect(back(21, 28.13)).toEqual({ ms: 130, on: false, played: true })
  })

  it('does not take a pickup a triplet 8th ahead for the one', () => {
    expect(back(21, 27.8)).toEqual({ ms: -200, on: false, played: true })
  })

  it('hears nothing a beat or more away, and says when the silent bars were empty', () => {
    expect(back(21, 29)).toEqual({ ms: null, on: false, played: true })
    expect(back(19, 28)).toEqual({ ms: 0, on: true, played: false })
    // The return itself, played a little early, is not playing through the silence.
    expect(back(27.95)).toEqual({ ms: -50, on: true, played: false })
  })
})

describe('2.2: the check, three choruses', () => {
  const hit = (t: number, rms = 0.2): TakeFrame => ({ t, rms, pitch: null, onset: true })
  const bars = barsOf(36) // 2 s a bar from 10 s: bar 5 at 18 s, bar 9 at 26 s, a chorus every 24 s
  const take = (frames: TakeFrame[], patch: Partial<Take> = {}): Take => ({
    key: { tonic: 'A', mode: 'major' },
    chart: chartOf('17 47 17 17 47 47 17 17 57 47 17 57', 'A'),
    feel: { beats: 4, steps: 3, swing: 0 },
    bars,
    notes: [],
    frames,
    timed: true,
    ...patch,
  })
  /** A hit in the silent bars and one at bar 9, `off` seconds from its beat 1, in each chorus. */
  const run = (...off: number[]) => off.flatMap((o, c) => [hit(20 + 24 * c), hit(26 + 24 * c + o)])

  it('leaves it to the player whether a hit on the one of bar 9 in every chorus was the 5 chord', () => {
    expect(formCheck(take(run(0.02, -0.05, 0)), 0.1)).toEqual({
      pass: false,
      self: true,
      detail: 'On beat 1 of bar 9 in 3 of 3 choruses (20 ms late, 50 ms early, right on it)',
    })
  })

  it('is not sure when a chorus came back late, or not at all, or its silent bars were empty', () => {
    expect(formCheck(take(run(0.02, 0.3, 0)), 0.1)).toEqual({
      pass: false,
      detail: 'On beat 1 of bar 9 in 2 of 3 choruses (20 ms late, 300 ms late, right on it)',
    })
    expect(formCheck(take([...run(0, 0), hit(70)]), 0.1)).toMatchObject({
      pass: false,
      detail: 'On beat 1 of bar 9 in 2 of 3 choruses (right on it, right on it, no hit near it)',
    })
    expect(formCheck(take([...run(0, 0), hit(74)]), 0.1)).toMatchObject({
      pass: false,
      detail:
        'On beat 1 of bar 9 in 2 of 3 choruses (right on it, right on it, right on it with bars 5–8 empty)',
    })
  })

  it('leaves out hits under the gate', () => {
    const quiet = run(0, 0, 0).map((f, i) => (i === 5 ? { ...f, rms: 0.05 } : f))
    expect(formCheck(take(quiet), 0.1).pass).toBe(false)
  })

  it('never passes under three choruses, nor with nothing played', () => {
    expect(formCheck(take(run(0, 0), { bars: bars.slice(0, 24) }), 0.1).pass).toBe(false)
    expect(formCheck(take([]), 0.1).pass).toBe(false)
  })

  it('leaves the grade to the player until latency is calibrated', () => {
    expect(formCheck(take(run(0, 0, 0), { timed: false }), 0.1)).toMatchObject({ pass: false, self: true })
  })

  it('keeps the band out of bars 5 to 8', () => {
    expect(SILENT.map((i) => i + 1)).toEqual([5, 6, 7, 8])
  })
})

describe('2.6: shell chords for the 12 bars', () => {
  const frets = (key: string, opts = {}) => {
    const run = bluesShells(key, opts)
    // Bars 1, 2 and 9: the 1, the 4 and the 5.
    return [0, 1, 8].map((i) => {
      const f = Array<number | null>(6).fill(null)
      for (const n of run[i]!.notes) f[6 - n.string] = n.fret
      return chart({ frets: f })
    })
  }

  it('is the 12-bar blues, one chord a bar', () => {
    const run = bluesShells('A')
    expect(run.map((s) => s.number).join(' ')).toBe('17 47 17 17 47 47 17 17 57 47 17 57')
    expect(run.slice(0, 2).map((s) => s.symbol)).toEqual(['A7', 'D7'])
  })

  it('finds the three shapes a hand apart in level 2’s keys', () => {
    expect(frets('A')).toEqual(['5x56xx', 'x545xx', 'x767xx'])
    expect(frets('E')).toEqual(['x767xx', '5x56xx', '7x78xx'])
    expect(frets('G')).toEqual(['3x34xx', 'x323xx', 'x545xx'])
  })

  it('gives every chord its 1 3 b7, playable and within 3 frets of the others, in every key, capo and tuning', () => {
    for (const tuning of Object.values(TUNINGS))
      MAJOR_KEYS.forEach((key, i) => {
        const capo = i % 10
        const run = bluesShells(key, { tuning, capo })
        const where = `${key}, ${tuning.name}, capo ${capo}`
        expect(run, where).toHaveLength(12)
        const hand = run.map((s) => {
          const at = s.notes.map((n) => n.fret)
          expect(Math.min(...at), where).toBeGreaterThan(capo) // no open strings
          expect(Math.max(...at) - Math.min(...at), where).toBeLessThanOrEqual(3)
          expect(s.notes.map((n) => n.degree).sort(), where).toEqual(['1', '3', 'b7'])
          expect(s.notes[0]!.degree, where).toBe('1')
          return Math.min(...at)
        })
        expect(Math.max(...hand) - Math.min(...hand), where).toBeLessThanOrEqual(3)
      })
  })
})
