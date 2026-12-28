import { describe, expect, it } from 'vitest'
import { parseBars, realize } from '../theory/numbers'
import {
  CARDS,
  DEFAULT_OPTIONS,
  barLevels,
  bendTarget,
  cardOptions,
  check,
  findBends,
  needs,
  type CardOptions,
} from './cards'
import type { Take, TakeFrame } from './take'
import { barsOf, chartOf, n, popTake } from './take.fixture'
const o = (patch: Partial<CardOptions> = {}): CardOptions => ({ ...DEFAULT_OPTIONS, ...patch })
/** G D Em C: 3rds B F# G E, 7ths-or-5ths D A B G. Bars start at 10, 12, 14, 16, … */
const THIRDS = [59, 66, 67, 64]

describe('CARDS', () => {
  it('says for every card whether a lick can live in it: the card leaves the notes free', () => {
    expect(Object.fromEntries(CARDS.map((c) => [c.id, c.lick]))).toEqual({
      thirds: false, // chord tones only
      guide: false, // 3rds and 7ths only
      three: false,
      string: false, // every lick crosses strings
      rhythm: false, // one note
      space: true,
      motif: true,
      enclose: true,
      bends: true,
      dynamics: true,
      mix: false, // it says which 3rd goes over which chord
      aab: true,
    })
  })
})

describe('cardOptions', () => {
  const three = (chart: string, mode: 'major' | 'minor' = 'major', patch: Partial<CardOptions> = {}) =>
    cardOptions(o(patch), { tonic: 'A', mode }, realize(parseBars(chart).flat(), 'A')).degrees.join(' ')

  it('takes 1 2 3 over a major-key chart and 1 b3 4 over a blues or a minor one', () => {
    expect(three('1 5 6- 4')).toBe('1 2 3')
    expect(three('2-7 57 1maj7')).toBe('1 2 3')
    expect(three('17 47 17 57')).toBe('1 b3 4')
    expect(three('1-7 1-7 47 47')).toBe('1 b3 4')
    expect(three('1- 4- 5')).toBe('1 b3 4')
    expect(three('1- b6 b3', 'minor')).toBe('1 b3 4')
  })

  it('keeps the three notes the player picked', () => {
    expect(three('17 47', 'major', { degrees: ['5', '6', '1'], picked: true })).toBe('5 6 1')
    expect(three('1 4', 'major', { degrees: ['1', 'b3', '4'], picked: true })).toBe('1 b3 4')
  })
})

describe('check details', () => {
  it('have no closing full stop: they are joined into a sentence', () => {
    for (const c of CARDS)
      for (const take of [popTake([]), popTake([], 2)])
        expect(check(c.id, o(), take).detail).not.toMatch(/\.$/)
  })
})

describe('a take the mic can’t judge', () => {
  /** 8 loud-to-soft bars that would pass Bends and Dynamics, with no note heard. */
  const hiss = { ...popTake([]), frames: [...bend(10, 57, 59), ...bend(11, 57, 59), ...bend(12.1, 57, 62)] }
  it('never passes a card with no notes played', () => {
    for (const c of CARDS) expect([c.id, check(c.id, o(), hiss).pass]).toEqual([c.id, false])
  })
  it('never passes a card about changes on a chart that has none, and says what the card needs', () => {
    const one = { ...popTake([n(59, 10), n(62, 12), n(59, 18)]), chart: chartOf('1 1', 'G') }
    for (const id of ['thirds', 'guide', 'enclose'] as const) {
      expect(needs(id, one.key, one.chart.flat())).toBe('a chart with changes')
      expect(check(id, o(), one)).toEqual({ pass: false, detail: 'This card needs a chart with changes' })
    }
    expect(needs('space', one.key, one.chart.flat())).toBeNull()
    expect(needs('thirds', one.key, popTake([]).chart.flat())).toBeNull()
    expect(needs('thirds', one.key, [])).toBeNull() // the chart doesn't read: the page says so
  })
  it('never passes 3 over 1, b3 over 4 on a chart without a dominant 1 and 4', () => {
    const on = (text: string) => needs('mix', { tonic: 'A', mode: 'major' }, chartOf(text, 'A').flat())
    expect(on('17 47 17 57')).toBeNull()
    expect(on('19 413')).toBeNull()
    for (const text of ['1 4 5', '17 57', '1-7 47', '17 4maj7'])
      expect(on(text), text).toBe('a blues, with dominant 7ths on 1 and 4')
    expect(check('mix', o(), popTake([n(59, 10)]))).toEqual({
      pass: false,
      detail: 'This card needs a blues, with dominant 7ths on 1 and 4',
    })
  })
})

describe('three notes only', () => {
  const set = o({ degrees: ['1', '2', '3'] }) // G A B
  it('passes with 90% of 8 or more notes in the set', () => {
    const notes = [55, 57, 59, 57, 55, 59, 57, 55, 59, 62].map((m, i) => n(m, 10 + i * 0.5))
    expect(check('three', set, popTake(notes))).toMatchObject({
      pass: true,
      detail: '9 of 10 notes were 1 2 3',
    })
  })
  it('does not pass at 80%', () => {
    const notes = [55, 57, 59, 57, 55, 59, 57, 55, 62, 62].map((m, i) => n(m, 10 + i * 0.5))
    expect(check('three', set, popTake(notes)).pass).toBe(false)
  })
})

describe('one string only', () => {
  it('is graded by the player', () => {
    expect(check('string', o(), popTake([n(55, 10)]))).toMatchObject({ pass: false, self: true })
  })
})

describe('chord tones, 3rd on beat 1', () => {
  it('passes when every change of a chorus lands on its 3rd', () => {
    const take = popTake(THIRDS.map((m, i) => n(m, 10 + 2 * i)))
    expect(check('thirds', o(), take)).toMatchObject({
      pass: true,
      detail: '4 of 8 changes on the 3rd, 4 of 4 notes chord tones',
    })
  })
  it('does not pass when under 90% of that chorus is chord tones', () => {
    // Each 3rd on beat 1, then a C# on every other beat.
    const junk = THIRDS.flatMap((m, i) => [0, 0.5, 1, 1.5].map((b) => n(b ? 61 : m, 10 + 2 * i + b)))
    expect(check('thirds', o(), popTake(junk))).toMatchObject({
      pass: false,
      detail: '4 of 8 changes on the 3rd, 4 of 16 notes chord tones',
    })
    // The next chorus is clean: it passes on its own.
    const clean = THIRDS.map((m, i) => n(m, 18 + 2 * i))
    expect(check('thirds', o(), popTake([...junk, ...clean])).pass).toBe(true)
  })
  it('counts a 3rd picked a grid step ahead of its change', () => {
    const early = popTake(THIRDS.map((m, i) => n(m, i ? 9.75 + 2 * i : 10)))
    expect(check('thirds', o(), early).pass).toBe(true)
  })
  it('does not pass when one change lands on the root', () => {
    const take = popTake([59, 62, 67, 64].map((m, i) => n(m, 10 + 2 * i)))
    expect(check('thirds', o(), take).pass).toBe(false)
  })
})

describe('guide tones', () => {
  it('names the tones the line really has on this chart', () => {
    const line = (text: string) =>
      CARDS.find((c) => c.id === 'guide')!.line(DEFAULT_OPTIONS, realize(parseBars(text).flat(), 'C'))
    expect(line('1 5 6- 4')).toContain('line of 3rds and 5ths,')
    expect(line('17 47 57')).toContain('line of 3rds and 7ths,')
    expect(line('1 57')).toContain('line of 3rds and 7ths (5ths on triads),')
  })

  it('passes on 3rds and 7ths (5ths in triads) at every change of a chorus', () => {
    const take = popTake([59, 57, 59, 60].map((m, i) => n(m, 10 + 2 * i))) // B(3) A(5) B(5) C(1)… C is not
    expect(check('guide', o(), take).pass).toBe(false)
    const line = popTake([59, 57, 59, 60 + 7].map((m, i) => n(m, 10 + 2 * i))) // … G (5 of C)
    expect(check('guide', o(), line)).toMatchObject({ pass: true })
  })
})

describe('one note, rhythm only', () => {
  const eight = Array.from({ length: 8 }, (_, i) => n(55, 10 + i * 0.75 + 0.01))
  it('passes with 8 notes on the one pitch class, in time', () => {
    expect(check('rhythm', o({ degree: '1' }), popTake(eight)).pass).toBe(true)
  })
  it('does not pass with another note or loose timing', () => {
    expect(check('rhythm', o({ degree: '1' }), popTake([...eight, n(57, 16)])).pass).toBe(false)
    const late = eight.map((x) => ({ ...x, start: x.start + 0.06 }))
    expect(check('rhythm', o({ degree: '1' }), popTake(late)).pass).toBe(false)
    expect(check('rhythm', o({ degree: '1' }), { ...popTake(late), timed: false }).pass).toBe(true)
  })
})

describe('space', () => {
  // Play bars 0-1 and 4-5, rest 2-3 and 6-7.
  const play = [n(59, 10), n(62, 12.5), n(59, 18), n(62, 20.5)]
  it('passes with notes in every play pair and none picked in a rest', () => {
    expect(check('space', o(), popTake(play)).pass).toBe(true)
  })
  it('lets a note picked a step before the next play pair count as a pickup', () => {
    expect(check('space', o(), popTake([...play, n(55, 17.8)])).pass).toBe(true)
  })
  it('does not pass with a note picked in a rest', () => {
    expect(check('space', o(), popTake([...play, n(55, 15)]))).toMatchObject({
      pass: false,
      detail: 'Rests kept clear: 1 of 2',
    })
  })
})

describe('motif', () => {
  // 1 5 6- 4 loops: 12 bars from 10 s. Motif G A B G in bars 1-2, then a 2-bar step each.
  const seg = (s: number, midis: number[], shift = 0) =>
    midis.map((m, i) => n(m, 10 + 4 * s + shift + i * 0.5))
  const notes = [
    ...seg(0, [55, 57, 59, 55]),
    ...seg(1, [55, 57, 59, 55]), // repeat
    ...seg(2, [57, 59, 60, 57]), // transpose
    ...seg(3, [55, 57, 59, 55], 0.5), // displace by a beat
    ...seg(4, [59, 57, 55, 59]), // invert
    ...seg(5, [55, 57, 59, 55, 57, 62]), // extend
  ]
  it('hears each step and passes with 4 of 5', () => {
    expect(check('motif', o(), popTake(notes, 12))).toMatchObject({
      pass: true,
      detail: 'Heard repeat, transpose, displace, invert, extend (5 of 5)',
    })
  })
  it('does not count an undisplaced repeat as displaced', () => {
    const flat = [...notes.slice(0, 12), ...seg(3, [55, 57, 59, 55]), ...notes.slice(16)]
    expect(check('motif', o(), popTake(flat, 12)).detail).toBe(
      'Heard repeat, transpose, invert, extend (4 of 5)',
    )
  })
  it('asks for a 3 to 5 note idea first', () => {
    expect(check('motif', o(), popTake([n(55, 10)], 12))).toMatchObject({
      pass: false,
      detail: 'State a 3 to 5 note idea in bars 1–2',
    })
  })
})

describe('enclosures', () => {
  // Land each change on its 3rd, approached from the scale note above and the half step below.
  const enclose = (target: number, at: number) => [
    n(target + 1, at - 0.5),
    n(target - 1, at - 0.25),
    n(target, at),
  ]
  it('passes when half the changes are enclosed', () => {
    const notes = [n(59, 10), ...enclose(66, 12), ...enclose(67, 14), ...enclose(64, 16), n(59, 18)]
    expect(check('enclose', o(), popTake(notes))).toMatchObject({
      pass: true,
      detail: '3 of 7 changes enclosed',
    })
  })
  it('does not pass when only approached from one side', () => {
    const notes = [12, 14, 16, 18].flatMap((at, i) => {
      const t = [66, 67, 64, 59][i]!
      return [n(t + 2, at - 0.5), n(t + 1, at - 0.25), n(t, at)]
    })
    expect(check('enclose', o(), popTake(notes)).pass).toBe(false)
  })
})

/** A bend from `from` up to `to` (fractional MIDI) at `t`, then held 0.2 s. */
function bend(t: number, from: number, to: number): TakeFrame[] {
  const f: TakeFrame[] = [{ t, rms: 0.1, pitch: from, onset: true }]
  for (let k = 1; k <= 5; k++) f.push({ t: t + k * 0.01, rms: 0.1, pitch: from, onset: false })
  for (let k = 1; k <= 10; k++)
    f.push({ t: t + 0.05 + k * 0.01, rms: 0.1, pitch: from + ((to - from) * k) / 10, onset: false })
  for (let k = 1; k <= 20; k++) f.push({ t: t + 0.15 + k * 0.01, rms: 0.1, pitch: to, onset: false })
  return f
}

describe('bends to pitch', () => {
  const take = (frames: TakeFrame[]): Take => ({ ...popTake([n(57, 10)]), frames })
  it('counts a bend that rises without a new pick and holds on a chord tone', () => {
    const frames = [...bend(10, 57, 59.05), ...bend(11, 57, 58.9), ...bend(14, 57, 59)] // A to B over G, G, Em
    expect(findBends(take(frames)).map((b) => b.to)).toEqual([59, 59, 59])
    expect(check('bends', o(), take(frames))).toMatchObject({ pass: true, detail: '3 bends to a chord tone' })
  })
  it('ignores a bend that stops short or lands off the chord', () => {
    const frames = [...bend(10, 57, 58.5), ...bend(12, 55, 57 - 0.3), ...bend(16, 62, 64)]
    expect(findBends(take(frames)).map((b) => b.to)).toEqual([64]) // E over C
  })
  it('aims at the nearest chord tone above the picked note, never below it', () => {
    const over = (root: string, pitch: number, picked: number) =>
      bendTarget(pitch, picked, { root, quality: 'maj' }, { tonic: 'G', mode: 'major' })
    expect(over('G', 58.9, 57)).toEqual({ midi: 59, note: 'B', cents: -10 })
    expect(over('G', 59.2, 57.1)).toEqual({ midi: 59, note: 'B', cents: 20 }) // a little past it
    expect(over('C', 62, 60)).toEqual({ midi: 64, note: 'E', cents: -200 }) // D bent from C aims at E, not back at C
    expect(over('C', 60.1, 59.9)).toEqual({ midi: 64, note: 'E', cents: -390 }) // a chord tone, just picked: the next one
  })
})

describe('dynamics', () => {
  const take = (rms: number[]): Take => ({
    ...popTake([n(60, 10)]),
    frames: rms.flatMap((r, bar) =>
      Array.from({ length: 10 }, (_, k) => ({
        t: 10 + bar * 2 + k * 0.2,
        rms: r,
        pitch: 60,
        onset: k === 0,
      })),
    ),
  })
  const arc = [0.01, 0.01, 0.02, 0.03, 0.05, 0.07, 0.1, 0.06]
  it('measures each bar in dB', () => {
    expect(barLevels(take(arc))[0]).toBeCloseTo(-40)
    expect(barLevels(take(arc))[6]).toBeCloseTo(-20)
  })
  it('passes a soft-to-loud arc that eases at bar 8', () => {
    expect(check('dynamics', o(), take(arc))).toMatchObject({
      pass: true,
      detail: 'Up 20 dB from the softest of bars 1–2 to the peak at bar 7',
    })
  })
  it('does not pass a flat level or a peak at bar 8', () => {
    expect(check('dynamics', o(), take(arc.map(() => 0.05))).pass).toBe(false)
    expect(check('dynamics', o(), take([...arc.slice(0, 7), 0.2])).pass).toBe(false)
  })
})

/** The 12-bar blues in A, triplets, 120 bpm: bars of 2 s from 10 s, a beat 0.5 s, a grid step 1/6 s. */
const blues = (notes: Take['notes'], bars = 12): Take => ({
  key: { tonic: 'A', mode: 'major' },
  chart: chartOf('17 47 17 17 47 47 17 17 57 47 17 57', 'A'),
  feel: { beats: 4, steps: 3, swing: 0 },
  bars: barsOf(bars),
  notes,
  frames: [],
  timed: true,
})
/** Beat 1 of chart bar `b`, counted from 1 as on the page. */
const bar = (b: number) => 10 + 2 * (b - 1)

describe('3 over 1, b3 over 4', () => {
  // The nine changes of the chorus, each on C# over A7, C over D7 and G# over E7.
  const line = (hold = 0.2) =>
    (
      [
        [1, 61],
        [2, 60],
        [3, 61],
        [5, 60],
        [7, 61],
        [9, 56],
        [10, 60],
        [11, 61],
        [12, 56],
      ] as const
    ).map(([b, midi]) => n(midi, bar(b), bar(b) + hold))
  const without = (...bars: number[]) => line().filter((x) => !bars.some((b) => x.start === bar(b)))

  it('passes with the changes landed, the 3 over the 1 and the b3 over the 4', () => {
    expect(check('mix', o(), blues(line()))).toEqual({
      pass: true,
      detail: '9 of 9 changes landed, 3 heard over the 1, b3 heard over the 4',
    })
  })
  it('takes 80% of the changes, not less', () => {
    expect(check('mix', o(), blues(without(12))).pass).toBe(true) // 8 of 9
    expect(check('mix', o(), blues(without(11, 12)))).toMatchObject({
      pass: false,
      detail: '7 of 9 changes landed, 3 heard over the 1, b3 heard over the 4',
    })
  })
  it('does not pass without the 3 over the 1, or without the b3 over the 4', () => {
    const swap = (from: number, to: number) => line().map((x) => (x.midi === from ? { ...x, midi: to } : x))
    expect(check('mix', o(), blues(swap(61, 57)))).toEqual({
      pass: false,
      detail: '9 of 9 changes landed, no 3 over the 1, b3 heard over the 4',
    })
    expect(check('mix', o(), blues(swap(60, 62)))).toEqual({
      pass: false,
      detail: '9 of 9 changes landed, 3 heard over the 1, no b3 over the 4',
    })
  })
  it('lets the 3 pass by over the 4, but not sit there for a beat', () => {
    const at = (from: number, to: number) => blues([...line(), n(61, from, to)])
    expect(check('mix', o(), at(bar(5) + 1, bar(5) + 1.3)).pass).toBe(true)
    expect(check('mix', o(), at(bar(5) + 1, bar(5) + 1.5))).toEqual({
      pass: false,
      detail:
        '9 of 9 changes landed, 3 heard over the 1, b3 heard over the 4, but the 3 held over the 4 in bar 5',
    })
    // Held from the 1 chord into bar 2: only its time over the 4 counts.
    expect(check('mix', o(), at(bar(1) + 1.2, bar(2) + 0.2)).pass).toBe(true)
    expect(check('mix', o(), at(bar(1) + 1.2, bar(2) + 0.6)).pass).toBe(false)
    // An octave up is the same note.
    expect(check('mix', o(), blues([...line(), n(73, bar(6), bar(6) + 1)])).pass).toBe(false)
  })
  it('counts a 3 picked again and again over the 4 as held', () => {
    const repeated = Array.from({ length: 4 }, (_, i) =>
      n(61, bar(5) + 1 + i * 0.25, bar(5) + 1.2 + i * 0.25),
    )
    expect(check('mix', o(), blues([...line(), ...repeated])).detail).toContain('held over the 4 in bar 5')
    // Two apart, with something else between them, only pass by.
    const passing = [n(61, bar(5) + 1, bar(5) + 1.2), n(62, bar(5) + 1.25), n(61, bar(5) + 1.5, bar(5) + 1.7)]
    expect(check('mix', o(), blues([...line(), ...passing])).pass).toBe(true)
  })
  it('lands the slide from the b3 into the 3 on the downbeat of the 1', () => {
    const slide = line().flatMap((x) =>
      x.midi === 61 ? [n(60, x.start, x.start + 0.12), { ...x, start: x.start + 0.13 }] : [x],
    )
    expect(check('mix', o(), blues(slide))).toMatchObject({ pass: true })
    // Sitting on the b3 for a beat first is not a slide.
    const late = line().flatMap((x) =>
      x.midi === 61 ? [n(60, x.start, x.start + 0.5), { ...x, start: x.start + 0.5, end: x.end + 0.5 }] : [x],
    )
    expect(check('mix', o(), blues(late)).pass).toBe(false)
  })
  it('needs one whole chorus', () => {
    expect(check('mix', o(), blues(line(), 11)).pass).toBe(false)
  })
})

describe('A A B over 12 bars', () => {
  /** A phrase of 8ths from beat 1 of chart bar `b`, moved by `shift` seconds. */
  const say = (b: number, midis: number[], shift = 0) => midis.map((m, i) => n(m, bar(b) + shift + i * 0.25))
  const IDEA = [57, 60, 62, 64, 62] // A C D E D
  const ANSWER = [67, 64, 62, 60, 57, 55]
  const form = (again: Take['notes'], answer = say(9, ANSWER), idea = say(1, IDEA)) =>
    blues([...idea, ...again, ...answer])
  const pass = (t: Take) => check('aab', o(), t).pass

  it('passes with an idea, the same idea and an answer, and the rests kept', () => {
    expect(check('aab', o(), form(say(5, IDEA)))).toEqual({
      pass: true,
      detail: 'The idea came back in bars 5–6, a new answer in 9–10, 3 of 3 rests kept',
    })
  })
  it('knows the idea moved, bent to the new chord, or with a note more or less', () => {
    expect(pass(form(say(5, [62, 65, 67, 69, 67])))).toBe(true) // up a 4th
    expect(pass(form(say(5, [57, 60, 62, 66, 62])))).toBe(true) // E to F#, the 4's 3rd
    expect(pass(form(say(5, [57, 60, 62, 64, 62, 60])))).toBe(true) // a note on the end
    expect(pass(form(say(5, [60, 62, 64, 62])))).toBe(true) // the first note missed
  })
  it('does not take another phrase for it', () => {
    expect(check('aab', o(), form(say(5, [64, 62, 60, 57, 60])))).toEqual({
      pass: false,
      detail: 'Bars 5–6 were not the idea of 1–2, a new answer in 9–10, 3 of 3 rests kept',
    })
    expect(pass(form([]))).toBe(false)
  })
  it('knows short ideas by their notes, not by their ups and downs', () => {
    const short = [57, 60, 62]
    expect(pass(form(say(5, [60, 64, 69]), undefined, say(1, short)))).toBe(false) // up, up, but another tune
    expect(pass(form(say(5, [57, 61, 62]), undefined, say(1, short)))).toBe(true) // its b3 made a 3
    // An answer with the same ups and downs is still an answer.
    expect(pass(form(say(5, short), say(9, [55, 57, 64]), say(1, short)))).toBe(true)
  })
  it('wants an answer, and not the idea a third time', () => {
    expect(check('aab', o(), form(say(5, IDEA), []))).toEqual({
      pass: false,
      detail: 'The idea came back in bars 5–6, no answer in 9–10, 3 of 3 rests kept',
    })
    expect(check('aab', o(), form(say(5, IDEA), say(9, IDEA)))).toEqual({
      pass: false,
      detail: 'The idea came back in bars 5–6, the idea again in 9–10, 3 of 3 rests kept',
    })
  })
  it('keeps the rests: beat 1 may end a phrase, the last beat may pick up the next one', () => {
    const tail = [...say(1, IDEA), n(57, bar(3))]
    expect(pass(form([...say(5, IDEA), n(57, bar(7))], undefined, tail))).toBe(true)
    // Two pickup notes in the last beat of bar 4 start the idea again.
    expect(pass(form([n(57, bar(5) - 0.5), n(60, bar(5) - 0.25), ...say(5, [62, 64, 62])]))).toBe(true)
    expect(check('aab', o(), form([...say(5, IDEA), n(57, bar(3) + 1)]))).toEqual({
      pass: false,
      detail: 'The idea came back in bars 5–6, a new answer in 9–10, 2 of 3 rests kept',
    })
  })
  it('asks for an idea of three notes, and for all 12 bars', () => {
    expect(check('aab', o(), form(say(5, [57, 60]), undefined, say(1, [57, 60])))).toEqual({
      pass: false,
      detail: 'Say an idea of 3 notes or more in bars 1–2',
    })
    expect(check('aab', o(), { ...form(say(5, IDEA)), bars: barsOf(11) })).toEqual({
      pass: false,
      detail: 'Play all 12 bars',
    })
  })
  it('passes on any 12 bars of a longer take', () => {
    const second = form(say(5, IDEA)).notes.map((x) => ({ ...x, start: x.start + 24, end: x.end + 24 }))
    expect(pass(blues([n(57, 10), ...second], 24))).toBe(true)
  })
})
