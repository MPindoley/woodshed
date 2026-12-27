import { describe, expect, it } from 'vitest'
import { barsOf, chartOf, n, popTake } from '../../practice/take.fixture'
import type { Take, TakeFrame } from '../../practice/take'
import { STRING_SETS } from '../../theory/triads'
import { changesLanded, comping, endedEarly, ownPiece, strumOffsets, voiceLedRun } from './capstones'

describe('capstone 2: G C D G voice-led on each string set', () => {
  const run = voiceLedRun()

  it('is 16 bars: G C D G on each of the 4 sets, high set first', () => {
    expect(run).toHaveLength(16)
    expect(run.map((s) => s.symbol).join(' ')).toBe('G C D G '.repeat(4).trim())
    expect(run.map((s) => s.number).slice(0, 4)).toEqual(['1', '4', '5', '1'])
    const sets = Object.values(STRING_SETS)
    run.forEach((s, i) => expect(s.notes.map((x) => x.string)).toEqual([...sets[Math.floor(i / 4)]!]))
  })

  it('spells each chord', () => {
    const tones = { G: 'B D G', C: 'C E G', D: 'A D F#' } as const
    for (const s of run)
      expect(
        s.notes
          .map((x) => x.note)
          .sort()
          .join(' '),
      ).toBe(tones[s.symbol as keyof typeof tones])
  })

  it('leads each set’s voices by small moves', () => {
    for (let i = 0; i < 16; i++) {
      if (i % 4 === 0) continue
      const moves = run[i]!.notes.map((x, k) => Math.abs(x.midi - run[i - 1]!.notes[k]!.midi))
      expect(Math.max(...moves)).toBeLessThanOrEqual(3)
    }
  })
})

describe('capstones 3 and 6: 80% of the changes landed', () => {
  // 1 5 6- 4 in G (G D Em C), a change every 2 s from 10 s.
  const tones = [67, 62, 64, 60, 67, 62, 64, 60]
  const at = (midis: number[]) => popTake(midis.map((m, i) => n(m, 10 + 2 * i)))

  it('passes when 80% of the changes land on a chord tone', () => {
    expect(changesLanded(at(tones))).toEqual({ pass: true, detail: '8 of 8 changes landed on a chord tone' })
    // F# over C is not a chord tone: 7 of 8.
    expect(changesLanded(at([...tones.slice(0, 7), 66])).pass).toBe(true)
  })

  it('is not sure under 80%, or with nothing played', () => {
    expect(changesLanded(at([...tones.slice(0, 3), 66, 67, 62, 64, 66])).pass).toBe(false)
    expect(changesLanded(popTake([]))).toEqual({
      pass: false,
      detail: '0 of 8 changes landed on a chord tone',
    })
  })
})

describe('capstone 5: comping in time', () => {
  // 6/8 at 60 bpm: 2 beats of 3 eighths, a bar is 2 s, an eighth 1/3 s; 16 bars from 10 s.
  const step = 1 / 3
  const strum = (t: number, rms = 0.2): TakeFrame => ({ t, rms, pitch: null, onset: true })
  const take = (frames: TakeFrame[], timed = true): Take => ({
    key: { tonic: 'G', mode: 'major' },
    chart: chartOf('6- 4 1 5', 'G'),
    feel: { beats: 2, steps: 3, swing: 0 },
    bars: barsOf(16),
    notes: [],
    frames,
    timed,
  })
  // A strum on each beat: 32 strums, offsets in seconds.
  const beats = (off: (i: number) => number) => Array.from({ length: 32 }, (_, i) => strum(10 + i + off(i)))

  it('measures each strum against the nearest eighth', () => {
    const ms = strumOffsets(take([strum(10 + step + 0.02), strum(11.99), strum(12 + 2 * step - 0.015)]), 0.1)
    expect(ms.map(Math.round)).toEqual([20, -10, -15])
  })

  it('leaves out the count-in, quiet onsets and anything after the last bar', () => {
    const frames = [strum(9), strum(11, 0.05), strum(11), strum(42.5)]
    expect(strumOffsets(take(frames), 0.1).map((x) => Math.round(x) + 0)).toEqual([0])
  })

  it('passes when 80% of the strums land within ±30 ms', () => {
    expect(comping(take(beats(() => 0.01)), 0.1)).toEqual({
      pass: true,
      detail: '32 of 32 strums within ±30 ms',
    })
    expect(comping(take(beats((i) => (i % 6 === 0 ? 0.06 : 0))), 0.1).pass).toBe(true)
  })

  it('is not sure under 80%, or with fewer strums than bars', () => {
    expect(comping(take(beats((i) => (i % 3 === 0 ? 0.06 : 0))), 0.1)).toEqual({
      pass: false,
      detail: '21 of 32 strums within ±30 ms',
    })
    expect(comping(take(beats(() => 0).slice(0, 12)), 0.1).pass).toBe(false)
  })

  it('leaves the grade to the player until latency is calibrated', () => {
    const r = comping(
      take(
        beats(() => 0),
        false,
      ),
      0.1,
    )
    expect(r.pass).toBe(false)
    expect(r.self).toBe(true)
  })
})

describe('a capstone take stopped before its last bar', () => {
  const pass = { pass: true, detail: '1 of 1 changes landed on a chord tone' }

  it('is no mic pass, and says why', () => {
    expect(endedEarly(pass, 1, 36)).toEqual({
      pass: false,
      detail: '1 of 1 changes landed on a chord tone (take ended early)',
    })
  })

  it('keeps the result of a take that played every bar', () => {
    expect(endedEarly(pass, 36, 36)).toBe(pass)
  })

  it('keeps a result the player grades anyway', () => {
    const self = { pass: false, self: true, detail: 'grade this one by ear' }
    expect(endedEarly(self, 4, 16)).toEqual({ ...self, detail: 'grade this one by ear (take ended early)' })
  })
})

describe('capstone 7: a piece of 16 bars or more', () => {
  it('is the player’s to grade from 16 bars on, and not gradable under them', () => {
    expect(ownPiece(popTake([], 16))).toEqual({ pass: false, self: true, detail: '16 bars' })
    expect(ownPiece(popTake([], 9))).toEqual({
      pass: false,
      self: true,
      short: true,
      detail: '9 bars: the piece asks for 16 or more',
    })
  })
})
