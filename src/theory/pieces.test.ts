import { Note } from 'tonal'
import { describe, expect, it } from 'vitest'
import { chord } from './chords'
import { realize } from './numbers'
import { PIECES } from './pieces'
import { scale } from './scales'
import {
  barTicks,
  chordAt,
  playOrder,
  QUARTER,
  timeline,
  type Song,
  type SongBeat,
  type SongNote,
  type SongTrack,
} from './song'

const chroma = (note: string) => Note.chroma(note)!
const target = (n: SongNote) => n.midi + (n.bend ?? 0)
/** The chord's pitch classes at a place in the song, its slash bass included. */
function tones(song: Song, bar: number, at: number) {
  const [c] = realize([chordAt(song.bars, bar, at)!], song.key.tonic)
  return new Set(
    [...chord(c!.root, c!.quality).notes.map((n) => n.note), ...(c!.bass ? [c!.bass] : [])].map(chroma),
  )
}
/** Every beat with notes, with its bar. */
const played = (t: SongTrack) =>
  t.bars.flatMap((beats, bar) => beats.map((b) => ({ ...b, bar }))).filter((b) => b.notes.length)
const struck = (t: SongTrack) => played(t).filter((b) => !b.notes[0]!.tied)
const strums = (t: SongTrack) => struck(t).some((b) => b.stroke)
const beatOf = (song: Song) => (song.bars[0]!.time[1] === 8 ? 1.5 * QUARTER : QUARTER)

/** Notes from outside the key and the chord of the moment that a piece means, by degree, and what they are. */
const MEANT: Record<string, Record<string, string>> = {
  'piece-slow-kettle-blues': { b3: 'blue note', b7: 'blue note' },
}

/** Bars as played, once through with the repeats. */
const LENGTHS: Record<string, number> = {
  'piece-kitchen-window': 16,
  'piece-two-streets-over': 16 + 16 + 3,
  'piece-loose-gravel': 8 + 8 + 4 + 4,
  'piece-upstairs-shuffle': 12 + 12 + 1,
  'piece-slow-kettle-blues': 12 + 12,
  'piece-two-kinds-of-third': 12 + 12,
  'piece-rain-on-the-shed': 4 + 12 + 12 + 2,
}

it('has three pieces for level 1 and four for level 2', () => {
  expect(PIECES.map((p) => p.level)).toEqual([1, 1, 1, 2, 2, 2, 2])
  expect(new Set(PIECES.map((p) => p.id)).size).toBe(PIECES.length)
})

describe.each(PIECES.map((p) => [p.title, p] as const))('%s', (_, song) => {
  const tracks = song.tracks.map((t) => [t.name, t] as const)

  it('is as long as meant, at a tempo to learn it at, with a chord to start every bar', () => {
    expect(song.id).toMatch(/^piece-/)
    expect(playOrder(song.bars)).toHaveLength(LENGTHS[song.id]!)
    expect(song.bpm / (beatOf(song) / QUARTER)).toBeGreaterThanOrEqual(50)
    expect(song.bpm).toBeLessThanOrEqual(104)
    const seconds = timeline(song, playOrder(song.bars)).at(-1)!
    expect(seconds.start + seconds.length).toBeGreaterThan(30)
    expect(seconds.start + seconds.length).toBeLessThan(150)
    expect(song.bars.every((b) => b.chords[0]?.at === 0)).toBe(true)
    expect(song.bars.filter((b) => b.section).length, 'sections to loop').toBeGreaterThan(1)
    expect(song.bars[0]!.section).toBeTruthy()
    expect(song.style).toBeTruthy()
    expect(song.about!.length).toBeLessThan(110)
    // The page may count a minor key from its relative major, so the line names no chord numbers there.
    if (song.key.mode === 'minor') expect(song.about).not.toMatch(/the [b#]?[1-7]\b/)
  })

  it('ends at home', () => {
    const last = playOrder(song.bars).at(-1)!
    expect(chordAt(song.bars, last, Infinity)!.degree).toBe('1')
    const final = struck(song.tracks[0]!)
      .filter((b) => b.bar <= last)
      .at(-1)!
    expect(final.notes[0]!.degree).toBe('1')
    // The band strikes the last chord once and lets it ring under what the guitar still plays.
    expect(song.bars[last]!.chords).toMatchObject([{ degree: '1', at: 0, hit: 'hold' }])
    expect(song.bars.filter((b) => b.chords.some((c) => c.hit))).toHaveLength(1)
  })

  it.each(tracks)('%s: every bar adds up to its meter, one beat after another', (_, t) => {
    expect(t.bars).toHaveLength(song.bars.length)
    t.bars.forEach((beats, i) => {
      let at = 0
      for (const b of beats) {
        expect(b.at).toBe(at)
        const [of, inTime] = b.tuplet ?? [1, 1]
        expect(b.dur).toBe((((4 * QUARTER) / b.value) * (2 - 0.5 ** b.dots) * inTime) / of)
        at += b.dur
      }
      expect(at).toBe(barTicks(song.bars[i]!))
    })
  })

  it.each(tracks)('%s: stays in the key, the chord, or what it means to add', (_, t) => {
    const key = new Set(
      scale(song.key.tonic, song.key.mode === 'major' ? 'major' : 'natural-minor').map((n) => chroma(n.note)),
    )
    const outside = played(t).flatMap((b) =>
      b.notes.flatMap((n) =>
        [n.midi, target(n)]
          .filter((m) => !key.has(m % 12) && !tones(song, b.bar, b.at).has(m % 12))
          .map((m) => `bar ${b.bar + 1}: ${Note.fromMidiSharps(m)} (${n.degree})`)
          .filter(() => !(n.degree in (MEANT[song.id] ?? {}))),
      ),
    )
    expect(outside).toEqual([])
  })

  it.each(tracks)('%s: most strong beats have a chord tone', (_, t) => {
    const strong = struck(t).filter((b) => b.at % (2 * beatOf(song)) === 0)
    const inside = strong.filter((b) => b.notes.every((n) => tones(song, b.bar, b.at).has(target(n) % 12)))
    expect(inside.length / strong.length).toBeGreaterThanOrEqual(0.75)
  })

  it.each(tracks)('%s: lies under the hand', (_, t) => {
    const frets = (beats: readonly SongBeat[]) =>
      beats.flatMap((b) => b.notes.map((n) => n.fret)).filter(Boolean)
    for (const [i, beats] of t.bars.entries()) {
      const on = frets(beats)
      if (on.length) expect(Math.max(...on) - Math.min(...on), `bar ${i + 1}`).toBeLessThanOrEqual(4)
      expect(Math.max(0, ...on)).toBeLessThanOrEqual(17)
    }
    const all = struck(t)
    for (const b of all) {
      const strings = b.notes.map((n) => n.string)
      expect(new Set(strings).size).toBe(strings.length)
      for (const n of b.notes) {
        const pressed = n.tech.some((x) => x === 'bend' || x === 'vibrato' || x.startsWith('slide'))
        if (pressed) expect(n.fret, `bar ${b.bar + 1}`).toBeGreaterThan(0)
        // A whole step up is for the thin strings.
        if (n.bend) expect(n.string <= 3 && n.bend <= 2, `bar ${b.bar + 1}`).toBe(true)
      }
    }
    // As played, over the repeats too.
    const line = playOrder(song.bars)
      .flatMap((bar, i) =>
        all
          .filter((b) => b.bar === bar)
          .map((b) => ({ at: i * barTicks(song.bars[0]!) + b.at, on: frets([b]) })),
      )
      .filter((b) => b.on.length)
    line.slice(1).forEach((b, i) => {
      const from = line[i]!
      if (b.at - from.at < beatOf(song)) expect(Math.abs(b.on[0]! - from.on[0]!)).toBeLessThanOrEqual(7)
    })
  })
})

it('writes the walk-up of the shuffle in dominant 7ths, the 1 over its 5 too', () => {
  const shuffle = PIECES.find((p) => p.id === 'piece-upstairs-shuffle')!
  const homes = shuffle.bars.flatMap((b) => b.chords.filter((c) => c.degree === '1'))
  expect(homes.filter((c) => c.bass === '5')).toHaveLength(2)
  for (const c of homes) expect(chord('C', c.quality).notes.map((n) => n.degree)).toContain('b7')
})

it('plays the first ending of Two Kinds of Third in the hand position of its bar 9: E G# B, no stretch', () => {
  const thirds = PIECES.find((p) => p.id === 'piece-two-kinds-of-third')!
  const notes = struck(thirds.tracks[0]!).filter((b) => b.bar === 11)
  expect(notes.map(({ notes: [n] }) => [n!.string, n!.fret, n!.note])).toEqual([
    [3, 9, 'E'],
    [2, 9, 'G#'],
    [1, 7, 'B'],
  ])
})

it('shares no run of eight notes between two pieces, in any key', () => {
  const seen = new Map<string, string>()
  for (const song of PIECES)
    for (const t of song.tracks.filter((t) => !strums(t))) {
      const line = struck(t).map((b) => target(b.notes.at(-1)!))
      line.slice(7).forEach((_, i) => {
        const run = line
          .slice(i + 1, i + 8)
          .map((m, k) => m - line[i + k]!)
          .join(' ')
        const other = seen.get(run) ?? song.id
        expect(other, `${song.id} and ${other} share ${run}`).toBe(song.id)
        seen.set(run, song.id)
      })
    }
})
