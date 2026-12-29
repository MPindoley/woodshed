import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SONG } from '../theory/song.fixture'
import {
  playOrder,
  QUARTER as Q,
  timeline,
  type Song,
  type SongBar,
  type SongBeat,
  type SongChord,
  type SongNote,
  type SongTrack,
} from '../theory/song'
import { TUNINGS } from '../theory/fretboard'
import { playEvent } from './band'
import { startClock } from './clock'
import {
  countInBar,
  drumPart,
  songBar,
  spotTicks,
  startSong,
  type SongEvent,
  type SongPlay,
  type SongRun,
} from './song-player'

vi.mock('./band', () => ({ bandBus: () => ({}), cutBus: vi.fn(), playEvent: vi.fn() }))
vi.mock('./pluck', () => ({
  audio: () => ({ ctx: { currentTime: 0 } }),
  pluck: vi.fn(),
  scratch: vi.fn(),
  warm: vi.fn(),
}))
vi.mock('./clock', () => ({ click: vi.fn(), startClock: vi.fn(() => () => {}) }))

// At 120 a quarter lasts half a second.
const bar = (patch: Partial<SongBar> = {}): SongBar => ({ time: [4, 4], chords: [], ...patch })
const c = (degree: string, at = 0, hit?: SongChord['hit']): SongChord => ({
  degree,
  quality: 'maj',
  at,
  ...(hit && { hit }),
})
const note = (string: number, midi: number, patch: Partial<SongNote> = {}): SongNote => ({
  string,
  fret: 0,
  midi,
  note: 'C',
  degree: '1',
  tech: [],
  ...patch,
})
const beat = (at: number, dur: number, notes: SongNote[], patch: Partial<SongBeat> = {}): SongBeat => ({
  at: at * Q,
  dur: dur * Q,
  value: 4,
  dots: 0,
  voice: 0,
  notes,
  ...patch,
})
const guitar = (...bars: SongBeat[][]): SongTrack => ({
  name: 'Guitar',
  kind: 'strings',
  tuning: TUNINGS.standard,
  bars,
})
const song = (patch: Partial<Song>): Song => ({
  id: 't',
  title: 'T',
  source: 'file',
  time: 0,
  key: { tonic: 'C', mode: 'major' },
  bpm: 120,
  bars: [bar()],
  tracks: [],
  ...patch,
})
const playing = (s: Song, patch: Partial<SongPlay> = {}): SongPlay => ({
  song: s,
  order: playOrder(s.bars),
  loop: false,
  speed: 1,
  tracks: s.tracks.map((_, i) => i),
  mute: { drums: false, bass: false, keys: false },
  click: false,
  countIn: true,
  ...patch,
})
const run = (s: Song, patch: Partial<SongPlay> = {}, from = 0): SongRun => {
  const play = playing(s, patch)
  return { play, line: timeline(s, play.order, play.speed), from, counted: play.countIn }
}
const r3 = (x: number) => Math.round(x * 1000) / 1000
const events = (r: SongRun, step: number) => songBar(r, step, []).events.sort((a, b) => a.at - b.at)
const plucks = (r: SongRun, step: number) =>
  events(r, step).flatMap((e) => (e.part === 'pluck' ? [[r3(e.at), r3(e.dur), e.midi]] : []))
/** The times a part sounds. */
const at = (es: SongEvent[], part: SongEvent['part']) =>
  es.filter((e) => e.part === part).map((e) => r3(e.at))
/** The band's bass (pitch class) or keys (lowest note's too): time, length, note. */
const bass = (es: SongEvent[]) =>
  es.flatMap((e) => (e.part === 'bass' ? [[r3(e.at), r3(e.dur), e.notes![0]! % 12]] : []))
const keys = (es: SongEvent[]) =>
  es.flatMap((e) => (e.part === 'keys' ? [[r3(e.at), r3(e.dur), e.notes!.map((n) => n % 12).sort()]] : []))
const TRIAD = { C: [0, 4, 7], F: [0, 5, 9], G: [11, 2, 7].sort() }

describe('a track', () => {
  it('plays its notes on time, slower without changing the pitch', () => {
    const s = song({ tracks: [guitar([beat(0, 1, [note(3, 55)]), beat(1.5, 0.5, [note(2, 60)])])] })
    expect(plucks(run(s), 0)).toEqual([
      [0, 0.5, 55],
      [0.75, 0.25, 60],
    ])
    expect(plucks(run(s, { speed: 0.5 }), 0)).toEqual([
      [0, 1, 55],
      [1.5, 0.5, 60],
    ])
  })

  it('follows a tempo change in the song', () => {
    const line = [beat(2, 1, [note(3, 55)])]
    const s = song({ bars: [bar(), bar({ bpm: 60 })], tracks: [guitar(line, line)] })
    expect(plucks(run(s), 1)).toEqual([[2, 1, 55]])
  })

  it('holds a tie over the bar line as one note', () => {
    const s = song({
      bars: [bar(), bar(), bar()],
      tracks: [
        guitar(
          [beat(3, 1, [note(3, 55)])],
          [beat(0, 4, [note(3, 55, { tied: true })])],
          [beat(0, 1, [note(3, 55, { tied: true })]), beat(1, 1, [note(3, 55)])],
        ),
      ],
    })
    expect(plucks(run(s), 0)).toEqual([[1.5, 3, 55]])
    expect(plucks(run(s), 1)).toEqual([])
    expect(plucks(run(s), 2)).toEqual([[0.5, 0.5, 55]])
  })

  it('ties into the ending that is played next, not the one written next', () => {
    const s = song({
      bars: [bar({ open: true }), bar({ endings: [1], close: 2 }), bar({ endings: [2] })],
      tracks: [
        guitar(
          [beat(2, 2, [note(3, 55)])],
          [beat(0, 1, [note(3, 57)])],
          [beat(0, 2, [note(3, 55, { tied: true })])],
        ),
      ],
    })
    expect(run(s).play.order).toEqual([0, 1, 0, 2])
    expect(plucks(run(s), 0)).toEqual([[1, 1, 55]])
    expect(plucks(run(s), 2)).toEqual([[1, 2, 55]])
    expect(plucks(run(s), 3)).toEqual([])
  })

  it('strikes a tied note where a loop starts, each time round', () => {
    const s = song({
      bars: [bar(), bar()],
      tracks: [guitar([beat(0, 4, [note(3, 55)])], [beat(0, 4, [note(3, 55, { tied: true })])])],
    })
    const r = run(s, { order: [1], loop: true })
    expect(plucks(r, 0)).toEqual([[0, 2, 55]])
    expect(plucks(r, 1)).toEqual([[0, 2, 55]])
    // From the middle of the order too.
    expect(plucks(run(s, {}, 1), 1)).toEqual([[0, 2, 55]])
  })

  it('goes on past ties shorter than the ticks it allows for, as raw durations in a file leave them', () => {
    // A test's timeout can't stop an endless loop; this can.
    let reads = 0
    const tied = (string: number, midi: number): SongNote => ({
      ...note(string, midi),
      get tied() {
        if (++reads > 1000) throw new Error('This tie never ends')
        return true as const
      },
    })
    const tick = 1 / Q
    const played = (...beats: SongBeat[]) => plucks(run(song({ tracks: [guitar(beats)] })), 0)
    // Six ticks (3 ms) after a quarter.
    expect(
      played(
        beat(0, 1, [note(3, 55)]),
        beat(1, 6 * tick, [tied(3, 55)]),
        beat(1 + 6 * tick, 1, [note(2, 60)]),
      ),
    ).toEqual([
      [0, 0.503, 55],
      [0.503, 0.5, 60],
    ])
    // Two in a row, and one that opens the song: struck once, there.
    expect(
      played(
        beat(0, 2 * tick, [tied(3, 55)]),
        beat(2 * tick, 2 * tick, [tied(3, 55)]),
        beat(4 * tick, 2, [tied(3, 55)]),
      ),
    ).toEqual([[0, 1.002, 55]])
    // Nothing to hold, after a rest: struck, not taken for its own beginning.
    expect(played(beat(0, 1, []), beat(1, 6 * tick, [tied(3, 55)]))).toEqual([[0.5, 0.003, 55]])
  })

  it('bends, holds the bend through a tie and lets it down in the tied note', () => {
    const s = song({
      tracks: [
        guitar([
          beat(0, 2, [note(2, 62, { tech: ['bend'], bend: 2 })]),
          beat(2, 1, [note(2, 62, { tied: true, tech: ['release'] })]),
        ]),
      ],
    })
    const [e] = events(run(s), 0)
    expect(e).toMatchObject({ part: 'pluck', dur: 1.5 })
    expect(e).toHaveProperty('bend', { semis: 2, up: 0.04, release: true, down: 1.3 })
  })

  it('shakes a note with vibrato, a bent and a tied one too', () => {
    const s = song({
      tracks: [
        guitar([
          beat(0, 1, [note(2, 62, { tech: ['vibrato'] })]),
          beat(1, 1, [note(2, 64, { tech: ['bend', 'vibrato'], bend: 2 })]),
          beat(2, 1, [note(2, 60)]),
          beat(3, 1, [note(2, 60, { tied: true, tech: ['vibrato'] })]),
        ]),
      ],
    })
    expect(events(run(s), 0).map((e) => e.part === 'pluck' && e.bend)).toEqual([
      { semis: 0, vibrato: true },
      { semis: 2, up: 0.04, vibrato: true },
      { semis: 0, vibrato: true },
    ])
  })

  it('softens the note a hammer-on or a slide leads to, over the bar line too', () => {
    const s = song({
      bars: [bar(), bar()],
      tracks: [
        guitar(
          [
            beat(0, 1, [note(2, 60, { tech: ['hammer'] })]),
            beat(1, 1, [note(2, 62)]),
            beat(3, 1, [note(2, 64, { tech: ['slide-up'] })]),
          ],
          [beat(0, 1, [note(2, 65), note(3, 57)])],
        ),
      ],
    })
    const soft = (step: number) =>
      events(run(s), step).map((e) => (e.part === 'pluck' ? [e.midi, !!e.soft, e.bend?.from] : []))
    expect(soft(0)).toEqual([
      [60, false, undefined],
      [62, true, undefined],
      [64, false, undefined],
    ])
    expect(soft(1)).toEqual([
      [57, false, undefined],
      // A slide starts where it came from: a half step under.
      [65, true, -1],
    ])
  })

  it('strums across the strings and scratches dead ones', () => {
    const chord = [note(1, 64), note(2, 60), note(3, 55)]
    const dead = [note(5, 45, { tech: ['mute'] }), note(4, 50, { tech: ['mute'] })]
    const s = song({
      tracks: [
        guitar([
          beat(0, 1, chord, { stroke: 'down' }),
          beat(1, 1, chord, { stroke: 'up' }),
          beat(2, 1, dead),
        ]),
      ],
    })
    expect(plucks(run(s), 0).map(([t, , m]) => [t, m])).toEqual([
      [0, 55],
      [0.012, 60],
      [0.024, 64],
      [0.5, 64],
      [0.512, 60],
      [0.524, 55],
    ])
    expect(at(events(run(s), 0), 'scratch')).toEqual([1])
  })

  it('gives a bass the band’s bass sound', () => {
    const tuning = { id: 'b', name: 'Bass', strings: ['E1', 'A1', 'D2', 'G2'] }
    const s = song({ tracks: [{ ...guitar([beat(0, 4, [note(4, 31)])]), tuning }] })
    expect(events(run(s), 0)).toEqual([{ part: 'bass', at: 0, dur: 2, vel: 0.8, notes: [31] }])
  })

  it('maps General MIDI drums to the kit, and leaves out what has no match', () => {
    const drums: SongTrack = {
      name: 'Drums',
      kind: 'drums',
      bars: [[beat(0, 1, [note(0, 36), note(0, 42), note(0, 49)]), beat(1, 1, [note(0, 38), note(0, 81)])]],
    }
    const played = events(run(song({ tracks: [drums] })), 0)
    expect(played.map((e) => [e.part, e.at])).toEqual([
      ['kick', 0],
      ['hat', 0],
      ['open', 0],
      ['snare', 0.5],
    ])
    expect([37, 46, 51, 50, 41].map(drumPart)).toEqual(['rim', 'open', 'hat', 'snare', 'kick'])
  })

  it('sounds only the tracks asked for', () => {
    const s = song({
      tracks: [guitar([beat(0, 1, [note(3, 55)])]), guitar([beat(0, 1, [note(3, 57)])])],
    })
    expect(plucks(run(s, { tracks: [1] }), 0)).toEqual([[0, 0.5, 57]])
  })
})

describe('the click', () => {
  const kinds = (time: SongBar['time']) =>
    countInBar(run(song({ bars: [bar({ time })] }))).map((e) => [e.part, r3(e.at)])

  it('counts every beat of the meter, 6/8 in two groups', () => {
    expect(kinds([3, 4])).toEqual([
      ['accent', 0],
      ['beat', 0.5],
      ['beat', 1],
    ])
    expect(kinds([6, 8])).toEqual([
      ['accent', 0],
      ['sub', 0.25],
      ['sub', 0.5],
      ['beat', 0.75],
      ['sub', 1],
      ['sub', 1.25],
    ])
    expect(kinds([7, 8])).toHaveLength(7)
  })

  it('clicks through the song only when asked', () => {
    expect(events(run(song({})), 0)).toEqual([])
    expect(at(events(run(song({}), { click: true }), 0), 'beat')).toEqual([0.5, 1, 1.5])
  })
})

describe('the band', () => {
  const pop = (bars: SongBar[], patch: Partial<Song> = {}) => song({ style: 'pop', bars, ...patch })

  it('plays the style on the chords, and leaves out a muted part', () => {
    const s = pop([bar({ chords: [c('1')] }), bar({ chords: [c('4')] })])
    const es = events(run(s), 0)
    expect(at(es, 'kick')).toEqual([0, 1, 1.75])
    expect(at(es, 'snare')).toEqual([0.5, 1.5])
    expect(keys(es)).toEqual([[0, 2, TRIAD.C]])
    expect(bass(es).at(-1)).toEqual([1.75, 0.225, 4]) // E, a half step below the F to come
    const muted = events(run(s, { mute: { drums: true, bass: false, keys: true } }), 0)
    expect(new Set(muted.map((e) => e.part))).toEqual(new Set(['bass']))
  })

  it('changes chord at its tick, not at the bar’s middle', () => {
    const es = events(run(pop([bar({ chords: [c('1'), c('5', 3 * Q)] })])), 0)
    expect(keys(es)).toEqual([
      [0, 1.5, TRIAD.C],
      [1.5, 0.5, TRIAD.G],
    ])
    expect(bass(es).map(([t, , pc]) => [t, pc])).toEqual([
      [0, 0],
      [0.25, 0],
      [0.5, 0],
      [0.75, 0],
      [1, 0],
      [1.25, 0],
      [1.5, 7], // the root as it comes, where the pattern has a 5th
      [1.75, 7], // nothing comes after it: the root
    ])
  })

  it('carries the chord on paper into a later ending and a repeat, on every pass', () => {
    const bars = [
      bar({ chords: [c('1')] }),
      bar({ open: true }),
      bar({ chords: [c('4')] }),
      bar({ endings: [1], close: 2, chords: [c('5')] }),
      bar({ endings: [2] }),
    ]
    const roots = (r: SongRun) => r.line.map((_, i) => bass(events(r, i))[0]![2])
    const r = run(pop(bars))
    expect(r.play.order).toEqual([0, 1, 2, 3, 1, 2, 4])
    expect(roots(r)).toEqual([0, 0, 5, 7, 0, 5, 5])
    // A loop starts on the chord it has on paper, each time it comes round.
    const loop = run(pop(bars), { order: [4], loop: true })
    expect([0, 1].map((i) => bass(events(loop, i))[0]![2])).toEqual([5, 5])
  })

  it('carries a chord on through a bar without one, and plays only drums before the first', () => {
    const s = pop([bar(), bar({ chords: [c('4')] }), bar({ chords: [c('1', 2 * Q)] }), bar()])
    expect(new Set(events(run(s), 0).map((e) => e.part))).toEqual(new Set(['kick', 'snare', 'hat']))
    expect(keys(events(run(s), 2)).map((k) => k[2])).toEqual([TRIAD.F, TRIAD.C])
    expect(keys(events(run(s), 3)).map((k) => k[2])).toEqual([TRIAD.C])
  })

  it('rests in a silent bar', () => {
    const s = pop([bar({ chords: [c('1')] }), bar({ silent: true }), bar({ chords: [c('1')] })])
    expect(events(run(s), 1)).toEqual([])
    // Nothing walks toward a bar that rests: the bass ends on its root.
    expect(bass(events(run(s), 0)).at(-1)![2]).toBe(0)
  })

  it('cuts a 4/4 pattern to 3/4 and to 7/8, and goes round it again in 5/4', () => {
    const inMeter = (time: SongBar['time']) => events(run(pop([bar({ time, chords: [c('1')] })])), 0)
    const three = inMeter([3, 4])
    expect(at(three, 'kick')).toEqual([0])
    expect(at(three, 'snare')).toEqual([0.5, 1])
    expect(at(three, 'hat')).toEqual([0, 0.25, 0.5, 0.75, 1, 1.25])
    expect(keys(three)).toEqual([[0, 1.5, TRIAD.C]])
    const seven = inMeter([7, 8])
    expect(at(seven, 'hat')).toHaveLength(7)
    expect(keys(seven)).toEqual([[0, 1.75, TRIAD.C]])
    expect(at(inMeter([5, 4]), 'kick')).toEqual([0, 1, 1.75, 2])
  })

  it('plays a 4/4 style in 6/8 in two, its off-beats on the last 8th', () => {
    const es = events(run(pop([bar({ time: [6, 8], chords: [c('1')] })])), 0)
    expect(at(es, 'kick')).toEqual([0])
    expect(at(es, 'snare')).toEqual([0.75])
    expect(at(es, 'hat')).toEqual([0, 0.5, 0.75, 1.25])
    expect(keys(es)).toEqual([[0, 1.5, TRIAD.C]])
    // 16ths too: funk's ghosts and stabs land on 8ths of the bar.
    const funk = events(run(pop([bar({ time: [6, 8], chords: [c('1')] })], { style: 'funk' })), 0)
    for (const e of funk) expect(r3((e.at / 0.25) % 1) % 1).toBe(0)
  })

  it('keeps the beat of a 6/8 style in 4/4', () => {
    const es = events(run(pop([bar({ chords: [c('1')] })], { style: 'pop68' })), 0)
    expect(at(es, 'snare')).toEqual([0.5, 1.5])
  })

  describe('a push', () => {
    it('comes an 8th early in its bar and is held over the beat', () => {
      const es = events(run(pop([bar({ chords: [c('1'), c('5', 2 * Q, 'push')] })])), 0)
      expect(keys(es)).toEqual([
        [0, 0.75, TRIAD.C],
        [0.75, 1.25, TRIAD.G],
      ])
      expect(bass(es).map(([t, , pc]) => [t, pc])).toEqual([
        [0, 0],
        [0.25, 0],
        [0.5, 0],
        [0.75, 7], // the push; no new note on beat 3
        [1.25, 7],
        [1.5, 2],
        [1.75, 7],
      ])
      expect(at(es, 'kick')).toEqual([0, 1, 1.75])
    })

    it('comes over the bar line, and isn’t struck again on the 1', () => {
      const r = run(pop([bar({ chords: [c('1')] }), bar({ chords: [c('4', 0, 'push')] })]))
      const before = events(r, 0)
      expect(keys(before)).toEqual([
        [0, 1.75, TRIAD.C],
        [1.75, 2.25, TRIAD.F],
      ])
      expect(bass(before).at(-1)).toEqual([1.75, 0.475, 5])
      const own = events(r, 1)
      expect(keys(own)).toEqual([])
      expect(bass(own)[0]![0]).toBe(0.25)
      expect(at(own, 'kick')[0]).toBe(0)
    })

    it('comes over a repeat and where a loop comes round, at that bar’s own chord', () => {
      const s = pop([
        bar({ open: true, chords: [c('4', 0, 'push')] }),
        bar({ close: 2, chords: [c('1')] }),
        bar({ chords: [c('5')] }),
      ])
      const last = (r: SongRun, step: number) => bass(events(r, step)).at(-1)!
      expect(last(run(s), 1)).toEqual([1.75, 0.475, 5]) // back to the 4
      expect(last(run(s), 3)[2]).toBe(6) // on to the 5: a walk-up
      expect(last(run(s, { loop: true }), 4)).toEqual([1.75, 0.475, 5])
      expect(last(run(s), 4)[2]).toBe(7) // the end: nothing to come
    })

    it('comes in the count-in, and on the beat without one', () => {
      const s = pop([bar({ chords: [c('4', 0, 'push')] })])
      expect(keys(countInBar(run(s)))).toEqual([[1.75, 2.25, TRIAD.F]])
      expect(keys(events(run(s), 0))).toEqual([])
      expect(keys(events(run(s, { countIn: false }), 0))).toEqual([[0, 2, TRIAD.F]])
    })

    it('comes on the last triplet where the band swings, with the hat', () => {
      const chords = [bar({ chords: [c('1'), c('5', 2 * Q, 'push')] }), bar({ chords: [c('4', 0, 'push')] })]
      const es = events(run(pop(chords, { style: 'shuffle' })), 0)
      // At 120 a triplet 8th is a sixth of a second: beat 3 is at 1 s, the bar line at 2 s.
      expect(
        bass(es)
          .filter(([, , pc]) => pc === 7 || pc === 5)
          .map(([t]) => t),
      ).toEqual([0.5, 0.833, 1.833])
      expect(at(es, 'hat')).toEqual(expect.arrayContaining([0.833, 1.833]))
      const six = [
        bar({ time: [6, 8], chords: [c('1')] }),
        bar({ time: [6, 8], chords: [c('4', 0, 'push')] }),
      ]
      expect(bass(events(run(pop(six, { style: 'shuffle' })), 0)).at(-1)![0]).toBe(1.25) // an 8th of 6/8
    })

    it('strikes the chord even where the groove rests', () => {
      const s = pop([bar({ chords: [c('1')] }), bar({ chords: [c('4', 0, 'push')] })], { style: 'country' })
      expect(keys(events(run(s), 0)).at(-1)).toEqual([1.75, 0.5, TRIAD.F])
    })
  })

  describe('a diamond', () => {
    const hold = (degree: string, at = 0) => c(degree, at, 'hold')

    it('is struck once and held to the next chord, with no groove under it', () => {
      const es = events(run(pop([bar({ chords: [hold('4'), c('1', 2 * Q)] })])), 0)
      expect(keys(es)[0]).toEqual([0, 1, TRIAD.F])
      expect(bass(es)[0]).toEqual([0, 1, 5])
      expect(at(es, 'kick')).toEqual([0, 1, 1.75])
      expect(at(es, 'hat')).toEqual([1, 1.25, 1.5, 1.75])
    })

    it('rings on into a later ending, and a pushed chord is played on there', () => {
      const bars = (first: SongChord) => [
        bar({ open: true, chords: [first] }),
        bar({ endings: [1], close: 2, chords: [c('5')] }),
        bar({ endings: [2] }),
      ]
      const held = run(pop(bars(hold('4'))))
      expect(bass(events(held, 0))).toEqual([[0, 2, 5]])
      expect(bass(events(held, 2))).toEqual([[0, 4, 5]])
      expect(bass(events(held, 3))).toEqual([])
      const pushed = run(pop(bars(c('4', 0, 'push'))))
      expect(bass(events(pushed, 3))[0]).toMatchObject([0, expect.any(Number), 5])
    })

    it('rings through the bars that carry it on, until the push that ends it', () => {
      const s = pop([bar({ chords: [hold('4')] }), bar(), bar({ chords: [c('1', 0, 'push')] })])
      const r = run(s)
      expect(keys(events(r, 0))).toEqual([[0, 3.75, TRIAD.F]])
      expect(events(r, 1).map((e) => [e.part, r3(e.at)])).toEqual([
        ['bass', 1.75],
        ['keys', 1.75],
      ])
    })

    it('ends with the song or the loop, and is struck again as the loop comes round', () => {
      const s = pop([bar({ chords: [hold('4')] }), bar()])
      expect(keys(events(run(s), 0))).toEqual([[0, 4, TRIAD.F]])
      const loop = run(s, { order: [1], loop: true })
      expect(keys(events(loop, 0))).toEqual([[0, 2, TRIAD.F]])
      expect(keys(events(loop, 1))).toEqual([[0, 2, TRIAD.F]])
    })
  })
})

describe('the spot', () => {
  it('moves on each 16th and on the notes between them', () => {
    const triplet = [0, 1 / 3, 2 / 3].map((t) => beat(t, 1 / 3, [note(3, 55)]))
    const s = song({ bars: [bar({ time: [2, 4] })], tracks: [guitar(triplet)] })
    expect(spotTicks(playing(s), 0)).toEqual([0, 240, 320, 480, 640, 720, 960, 1200, 1440, 1680])
    expect(spotTicks(playing(s, { tracks: [] }), 0)).toHaveLength(8)
  })
})

describe('startSong', () => {
  /** Runs the clock by hand, 25 ms at a time, up to a time. */
  const clock = (get: () => SongPlay, from = 0) => {
    const song = startSong(get, from)
    const schedule = vi.mocked(startClock).mock.lastCall![0]
    let until = 0
    return {
      song,
      to: (t: number) => {
        for (; until < t; until += 0.025) schedule(until, until + 0.025)
      },
    }
  }
  const t0 = (bars: { index: number; time: number }[], index: number) =>
    bars.find((b) => b.index === index)!.time - bars[0]!.time
  beforeEach(() => vi.mocked(playEvent).mockClear())

  it('counts in, plays each bar in order and ends', () => {
    const { song, to } = clock(() => playing(SONG))
    to(60)
    expect(song.bars.map((b) => b.index)).toEqual([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(playOrder(SONG.bars)).toEqual([0, 1, 2, 0, 1, 3, 4, 5, 6, 7])
    const start = song.bars[0]!.time
    expect(song.spot(start - 0.01)).toBeNull()
    expect(song.spot(start + 1.25)).toMatchObject({ step: -1, bar: -1 })
    expect(song.spot(start + 1.25)).toHaveProperty('tick', expect.closeTo(2 * Q))
    // Four bars and a half on, after the first ending: the first bar again.
    expect(song.spot(start + 2.5 * 4.5)).toMatchObject({ step: 3, bar: 0 })
    expect(song.spot(start + 2.5 * 11 + 1)).toBe('over')
  })

  it('starts from a place in the order, without a count-in when it is off', () => {
    const { song, to } = clock(() => playing(SONG, { countIn: false }), 6)
    to(60)
    expect(song.bars.map((b) => b.index)).toEqual([6, 7, 8, 9])
    expect(song.bars[0]!.time).toBeCloseTo(0.1, 1)
  })

  it('takes a new speed at the next bar, with no gap', () => {
    let speed = 1
    const { song, to } = clock(() => playing(SONG, { speed }))
    to(4) // in the first bar: count-in 2.5 s, then 2.5 s bars
    speed = 0.5
    to(60)
    expect([0, 1, 2, 3].map((i) => r3(t0(song.bars, i)))).toEqual([2.5, 5, 10, 15])
    for (const [i, b] of song.bars.slice(1).entries())
      expect(b.time).toBeCloseTo(song.bars[i]!.time + song.bars[i]!.length, 9)
  })

  it('loops until the loop is taken off, then ends with that pass', () => {
    let loop = true
    const { song, to } = clock(() => playing(SONG, { order: [4, 5], loop }))
    to(2.5 * 6)
    loop = false
    to(60)
    expect(song.bars.map((b) => b.index)).toEqual([-1, 0, 1, 2, 3, 4, 5])
  })

  it('doesn’t drift: after ten minutes of loops at double speed a bar is where the arithmetic puts it', () => {
    const s = song({ bpm: 97, bars: [bar(), bar({ time: [7, 8] }), bar({ bpm: 131 })] })
    const { song: played, to } = clock(() => playing(s, { loop: true, speed: 2 }))
    to(600)
    const pass = (4 * 60) / 194 + (3.5 * 60) / 194 + (4 * 60) / 262
    const last = Math.floor(played.bars.at(-1)!.index / 3)
    expect(last).toBeGreaterThan(180)
    expect(t0(played.bars, last * 3)).toBeCloseTo((4 * 60) / 194 + last * pass, 9)
  })
})
