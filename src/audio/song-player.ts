// Plays a song (theory/song.ts) bar by bar on the lookahead clock: its tracks, the band on its chords, and the click.
// `songBar` works out one bar's sounds, in seconds from the bar's start; `startSong` puts them on the audio clock.
import { Note } from 'tonal'
import { isSlur } from '../theory/licks'
import { realize, type RealizedChord } from '../theory/numbers'
import {
  barTicks,
  chordAt,
  inThrees,
  pushTicks,
  QUARTER,
  timeline,
  type PlayedBar,
  type Song,
  type SongBar,
  type SongBeat,
  type SongChord,
  type SongNote,
  type SongTrack,
} from '../theory/song'
import { arrangeBar, bassNote, fitStyle, keysVoicing, type BandEvent, type Part } from './backing'
import { bandBus, cutBus, playEvent } from './band'
import { click, startClock } from './clock'
import { mixOf, type Mix, type ScheduledBar } from './player'
import { audio, pluck, scratch, warm, type Bend } from './pluck'
import { STYLES } from './styles'

/** What to play. A change lands on the next bar; a new `order` starts over. */
export interface SongPlay {
  song: Song
  /** Written bars in the order to play them: `playOrder(song.bars)`, or a loop's bars. */
  order: readonly number[]
  /** Go round again at the end. */
  loop: boolean
  /** 1 = as written, 0.5 = half as fast; the pitch stays. */
  speed: number
  /** The tracks that sound, by their place in `song.tracks`. */
  tracks: readonly number[]
  /** The band's muted parts (it plays when the song has a `style`). */
  mute: Record<Mix, boolean>
  click: boolean
  countIn: boolean
}

/** Where the song is now. */
export interface SongSpot {
  /** Its place in `order`, going on past the end when it loops; -1 in the count-in. */
  step: number
  /** The written bar, -1 in the count-in, and the ticks since it began. */
  bar: number
  tick: number
}

/** A sound, in seconds from the start of its bar (a band event's `at` and `dur` too). */
export type SongEvent =
  | BandEvent
  | { part: 'pluck'; at: number; dur: number; midi: number; bend?: Bend; soft?: true }
  | { part: 'scratch' | 'accent' | 'beat' | 'sub'; at: number }

/** A song being played: `line` is one pass of its `order`, which began at step `from` with or without a count-in. */
export interface SongRun {
  play: SongPlay
  line: readonly PlayedBar[]
  from: number
  counted: boolean
}

const EIGHTH = QUARTER / 2
/** Seconds that count as the same moment. */
const SAME = 1e-4
/** Ticks two beats may be apart and still follow on: odd tuplets don't divide evenly. */
const NEAR = 8

const lineAt = (r: SongRun, step: number) => r.line[step % r.line.length]!
const barAt = (r: SongRun, step: number) => r.play.song.bars[lineAt(r, step).bar]!
const plays = (r: SongRun, step: number) => step < r.line.length || r.play.loop
/** Whether what rang in the bar before goes on into this one: not where the run starts, or a loop comes round. */
const joined = (r: SongRun, step: number) => step > r.from && step % r.line.length > 0

// The click.

const clicks = (bar: SongBar, tick: number): SongEvent[] =>
  Array.from({ length: bar.time[0] }, (_, k) => ({
    part: !k ? 'accent' : inThrees(bar) && k % 3 ? 'sub' : 'beat',
    at: (k * barTicks(bar) * tick) / bar.time[0],
  }))

// The tracks.

/** A General MIDI drum on our small kit: the nearest sound, or none. */
export function drumPart(midi: number): Part | undefined {
  if ([35, 36, 41, 43, 45].includes(midi)) return 'kick' // the low toms too
  if ([38, 39, 40, 47, 48, 50].includes(midi)) return 'snare' // the high toms too
  if ([42, 44, 51, 53, 54, 59, 69, 70, 82].includes(midi)) return 'hat' // rides, tambourine, shakers
  if ([46, 49, 52, 55, 57].includes(midi)) return 'open' // the crashes
  if ([37, 56, 75, 76, 77].includes(midi)) return 'rim' // cowbell, claves, wood blocks
  return undefined
}

/** A bass guitar's highest string (a 6-string's C3) and nothing above: such a track gets the band's bass sound. */
const BASS_TOP = 48
const isBass = (t: SongTrack) =>
  t.tuning
    ? Note.midi(t.tuning.strings.at(-1)!)! <= BASS_TOP
    : t.bars.every((bar) => bar.every((b) => b.notes.every((n) => n.midi <= BASS_TOP)))

type Place = { step: number; beat: SongBeat; note: SongNote }

const beatsOf = (r: SongRun, track: SongTrack, step: number) => track.bars[lineAt(r, step).bar] ?? []

/** The note that ends on this string just as this one starts, over the bar line too. */
function noteBefore(r: SongRun, track: SongTrack, { step, beat, note }: Place): SongNote | undefined {
  // Earlier ones only: a note shorter than `NEAR` would find itself.
  const own = beatsOf(r, track, step).filter((b) => b.voice === beat.voice && b.at < beat.at)
  const inBar = own.length > 0 || beat.at > NEAR
  if (!inBar && !joined(r, step)) return undefined
  const [beats, end] = inBar ? [own, beat.at] : [beatsOf(r, track, step - 1), barTicks(barAt(r, step - 1))]
  return beats
    .filter((b) => b.voice === beat.voice && Math.abs(b.at + b.dur - end) <= NEAR)
    .flatMap((b) => b.notes)
    .find((n) => n.string === note.string && (n.string || n.midi === note.midi))
}

/** The tied note this one goes on in, over the bar line too: always a later one, so a chain of ties ends. */
function noteAfter(r: SongRun, track: SongTrack, { step, beat, note }: Place): Place | undefined {
  const end = beat.at + beat.dur
  const over = Math.abs(end - barTicks(barAt(r, step))) <= NEAR
  if (over && !(plays(r, step + 1) && joined(r, step + 1))) return undefined
  const next = over ? step + 1 : step
  for (const b of beatsOf(r, track, next)) {
    if (b.voice !== beat.voice || Math.abs(b.at - (over ? 0 : end)) > NEAR) continue
    if (!over && b.at <= beat.at) continue
    const n = b.notes.find((x) => x.tied && x.string === note.string && x.midi === note.midi)
    if (n) return { step: next, beat: b, note: n }
  }
  return undefined
}

/** How long a struck note rings, its ties added up, and how it is bent on the way. */
function ring(r: SongRun, track: SongTrack, place: Place): { dur: number; bend?: Bend } {
  let dur = 0
  let bend: Bend | undefined
  for (let at: Place | undefined = place; at; at = noteAfter(r, track, at)) {
    const { note } = at
    const sec = at.beat.dur * lineAt(r, at.step).tick
    if (note.bend && !bend?.semis) bend = { ...bend, semis: note.bend, up: dur + 0.04 }
    if (bend?.semis && !bend.release && note.tech.includes('release'))
      bend = { ...bend, release: true, down: dur + sec * 0.6 }
    if (note.tech.includes('vibrato')) bend = { semis: 0, ...bend, vibrato: true }
    dur += sec
  }
  return { dur, bend }
}

function trackBar(r: SongRun, step: number, track: SongTrack): SongEvent[] {
  const { tick } = lineAt(r, step)
  const beats = beatsOf(r, track, step)
  if (track.kind === 'drums')
    return beats.flatMap((b) =>
      b.notes.flatMap((n): SongEvent[] => {
        const part = n.tied ? undefined : drumPart(n.midi)
        return part ? [{ part, at: b.at * tick, dur: 0, vel: 0.8 }] : []
      }),
    )
  const bass = isBass(track)
  return beats.flatMap((beat) => {
    const at = beat.at * tick
    const before = new Map(beat.notes.map((n) => [n, noteBefore(r, track, { step, beat, note: n })]))
    // A tie with nothing before it to hold (where a loop starts) is struck.
    const struck = beat.notes.filter((n) => !n.tied || before.get(n)?.midi !== n.midi)
    const rings = struck.filter((n) => !n.tech.includes('mute'))
    // A strum goes over the strings: from the lowest down, from the highest up.
    rings.sort((a, b) => b.string - a.string || a.midi - b.midi)
    if (beat.stroke === 'up') rings.reverse()
    const gap = beat.stroke ? Math.min(0.012, (beat.dur * tick) / 2 / rings.length) : 0
    const events: SongEvent[] = rings.map((note, i) => {
      const { dur, bend } = ring(r, track, { step, beat, note })
      const last = before.get(note)
      const soft = !!last?.tech.some(isSlur)
      const slid = last?.tech.some((t) => t === 'slide-up' || t === 'slide-down')
      if (bass) return { part: 'bass', at, dur, vel: soft ? 0.55 : 0.8, notes: [note.midi] }
      return {
        part: 'pluck',
        at: at + i * gap,
        dur: dur - i * gap,
        midi: note.midi,
        ...(slid ? { bend: { semis: 0, ...bend, from: last!.midi - note.midi } } : bend && { bend }),
        ...(soft && { soft }),
      }
    })
    return struck.length > rings.length ? [{ part: 'scratch', at }, ...events] : events
  })
}

// The band.

/** A chord in a bar, from tick `at`; `carried`: it began in an earlier bar and goes on. */
interface Sounding {
  chord: SongChord
  at: number
  carried?: true
}

function chordsOf(r: SongRun, step: number): Sounding[] {
  const own = barAt(r, step).chords.map((chord) => ({ chord, at: chord.at }))
  const carried = own[0]?.at === 0 ? undefined : chordAt(r.play.song.bars, lineAt(r, step).bar)
  return carried ? [{ chord: carried, at: 0, carried: true }, ...own] : own
}

/** The chord that a bar pulls in over its bar line, an 8th early. */
function pushedIn(r: SongRun, step: number): SongChord | undefined {
  const bar = barAt(r, step)
  const [first] = bar.chords
  return !bar.silent && first?.at === 0 && first.hit === 'push' ? first : undefined
}

/** Seconds a push comes early in this bar. */
const ahead = (r: SongRun, step: number) => {
  const { style } = r.play.song
  return pushTicks(barAt(r, step), style ? STYLES[style].steps : 2) * lineAt(r, step).tick
}

/** Seconds a held chord rings: to the next one, a silent bar, or the end. */
function holdFor(r: SongRun, step: number, { chord, at }: Sounding): number {
  let sec = -at * lineAt(r, step).tick
  for (let s = step; ; s++) {
    const { tick, length } = lineAt(r, s)
    const next = barAt(r, s).chords.find((c) => c.at > (s === step ? at : 0))
    if (next) return sec + next.at * tick - (next.hit === 'push' ? ahead(r, s) : 0)
    sec += length
    if (!plays(r, s + 1)) return sec
    if (pushedIn(r, s + 1)) return sec - ahead(r, s)
    if (!joined(r, s + 1) || barAt(r, s + 1).silent) return sec
    const [first] = chordsOf(r, s + 1)
    if (!first?.carried || first.chord !== chord) return sec
  }
}

const isChordal = (e: BandEvent) => e.part === 'bass' || e.part === 'keys'

/** The bass note and the chord struck at `at`: the groove's own, or added where it rests there. */
function chordHits(events: BandEvent[], at: number, early: number, chord: RealizedChord, prev: number[]) {
  return (['bass', 'keys'] as const).map((part): BandEvent => {
    const mine = events.filter((e) => e.part === part)
    const own = mine.find((e) => e.at > at - SAME && e.at < at + early / 2 - SAME)
    if (own) return { ...own, at }
    const next = mine.find((e) => e.at > at)?.at ?? Infinity
    const notes = part === 'bass' ? [bassNote('R', chord, chord)] : keysVoicing(chord, prev)
    return { part, at, dur: Math.min(early, next - at), vel: part === 'bass' ? 0.8 : 0.6, notes }
  })
}

/** `hits` moved from `at` to `early` seconds before it and held over the beat; the bass and keys there make way. */
function pushEarly(events: BandEvent[], hits: BandEvent[], at: number, early: number): BandEvent[] {
  const start = Math.max(0, at - early)
  return [
    ...events.flatMap((e) => {
      if (!isChordal(e) || e.at + e.dur <= start || e.at >= at + early / 2 - SAME) return [e]
      return e.at < start - SAME ? [{ ...e, dur: start - e.at }] : []
    }),
    ...hits.map((e) => ({ ...e, at: start, dur: e.dur + at - start })),
  ]
}

/** A bar of the style on its chords, with its own holds and pushes; what crosses its bar lines is `bandBar`'s. */
function groove(r: SongRun, step: number, prev: number[]): { events: BandEvent[]; voicing: number[] } {
  const { song } = r.play
  const bar = barAt(r, step)
  if (bar.silent || !song.style) return { events: [], voicing: prev }
  const { tick, length } = lineAt(r, step)
  const three = inThrees(bar)
  const beat = three ? 3 * EIGHTH : QUARTER
  const here = chordsOf(r, step)
  const chords = realize(
    here.map((c) => c.chord),
    song.key.tonic,
  )
  const following = plays(r, step + 1) && !barAt(r, step + 1).silent ? chordsOf(r, step + 1)[0] : undefined
  const next = following ? realize([following.chord], song.key.tonic)[0]! : chords.at(-1)
  const style = fitStyle(STYLES[song.style], Math.ceil(barTicks(bar) / beat), three)
  const { events: arranged, voicing } = arrangeBar(
    // With nothing to walk to, the bass ends on the root.
    following ? style : { ...style, bass: style.bass.replaceAll('A', 'R') },
    chords,
    next ?? { root: song.key.tonic, quality: 'maj' }, // no chord yet: only the drums play
    prev,
    here.map((c) => c.at / beat),
  )
  let events = arranged
    .map((e) => ({ ...e, at: e.at * beat * tick, dur: e.dur * beat * tick }))
    .filter((e) => e.at < length - SAME)
    .map((e) => ({ ...e, dur: Math.min(e.dur, length - e.at) }))
  const early = ahead(r, step)
  here.forEach((c, i) => {
    const at = c.at * tick
    if (c.chord.hit === 'push' && !c.carried && at)
      events = pushEarly(events, chordHits(events, at, early, chords[i]!, voicing), at, early)
    if (c.chord.hit !== 'hold') return
    const end = here[i + 1] ? here[i + 1]!.at * tick : length
    events = events.filter((e) => e.at < at - SAME || e.at >= end - SAME)
    if (c.carried && joined(r, step) && !barAt(r, step - 1).silent) return
    const dur = holdFor(r, step, c)
    events.push(
      { part: 'kick', at, dur: 0, vel: 1 },
      { part: 'open', at, dur: 0, vel: 1 },
      { part: 'bass', at, dur, vel: 0.8, notes: [bassNote('R', chords[i]!, chords[i]!)] },
      { part: 'keys', at, dur, vel: 0.6, notes: keysVoicing(chords[i]!, voicing) },
    )
  })
  return { events, voicing }
}

/** What the next bar pulls in over its bar line, put over the events of this one: of `bar`, the one before it, or the count-in. */
function withPush(r: SongRun, bar: number, next: number, events: BandEvent[], voicing: number[]) {
  const chord = plays(r, next) && r.play.song.style && pushedIn(r, next)
  if (!chord) return events
  const { length } = lineAt(r, bar)
  const [real] = realize([chord], r.play.song.key.tonic)
  const hits = chordHits(groove(r, next, voicing).events, 0, ahead(r, next), real!, voicing)
  return pushEarly(
    events,
    hits.map((e) => ({ ...e, at: length })),
    length,
    ahead(r, bar),
  )
}

function bandBar(r: SongRun, step: number, prev: number[]) {
  const { events, voicing } = groove(r, step, prev)
  // Its own push has sounded already, in the bar before.
  const pushed = (step > r.from || r.counted) && pushedIn(r, step)
  const left = pushed ? events.filter((e) => !isChordal(e) || e.at >= ahead(r, step) / 2 - SAME) : events
  return { events: withPush(r, step, step + 1, left, voicing), voicing }
}

const unmuted = (r: SongRun, events: BandEvent[]) => events.filter((e) => !r.play.mute[mixOf(e.part)])

/** One bar's sounds. `voicing` is the band's last keys chord, which the next bar leads on from. */
export function songBar(
  r: SongRun,
  step: number,
  voicing: number[],
): { events: SongEvent[]; voicing: number[] } {
  const { song, tracks, click: on } = r.play
  const band = bandBar(r, step, voicing)
  return {
    events: [
      ...tracks.flatMap((t) => (song.tracks[t] ? trackBar(r, step, song.tracks[t]) : [])),
      ...unmuted(r, band.events),
      ...(on ? clicks(barAt(r, step), lineAt(r, step).tick) : []),
    ],
    voicing: band.voicing,
  }
}

/** The bar before the first: a click a beat, and what the first bar pulls in early. */
export function countInBar(r: SongRun): SongEvent[] {
  return [
    ...clicks(barAt(r, r.from), lineAt(r, r.from).tick),
    ...unmuted(r, withPush(r, r.from, r.from, [], [])),
  ]
}

// Playing it.

/** The ticks of a written bar where the spot moves on: each 16th, and each beat of the tracks that sound. */
export function spotTicks({ song, tracks }: SongPlay, bar: number): number[] {
  const sixteenth = QUARTER / 4
  const grid = Array.from(
    { length: Math.ceil(barTicks(song.bars[bar]!) / sixteenth) },
    (_, i) => i * sixteenth,
  )
  const starts = tracks.flatMap((t) => (song.tracks[t]?.bars[bar] ?? []).map((b) => b.at))
  return [...new Set([...grid, ...starts])].sort((a, b) => a - b)
}

function sound(e: SongEvent, when: number, bus: AudioNode, keys: 'ep' | 'pad') {
  switch (e.part) {
    case 'pluck':
      return pluck(e.midi, when, e.dur, e.bend, bus, e.soft)
    case 'scratch':
      return scratch(when, 0.3, bus)
    case 'accent':
    case 'beat':
    case 'sub':
      return click(when, e.part, 0.4, bus)
    default:
      return playEvent(e, when, 1, bus, keys)
  }
}

export interface RunningSong {
  /** The bars scheduled so far, oldest first: `index` is the step, -1 the count-in. */
  bars: ScheduledBar[]
  /** Where it is at an audio-clock time (null before the first sound), or 'over' once the last bar has rung out. */
  spot: (now: number) => SongSpot | 'over' | null
  stop: () => void
}

/**
 * Play a song from a step of its order. `get()` is read at every bar, so a new speed, track, mute, click or loop lands
 * on the next bar; `order` and the song's bars must stay the ones it started with.
 */
export function startSong(get: () => SongPlay, from = 0): RunningSong {
  const { ctx } = audio()
  const bus = bandBus()
  const first = get()
  const { song, order } = first
  let r: SongRun = { play: first, line: timeline(song, order, first.speed), from, counted: first.countIn }
  // Every string it will pluck is made now, not while it plays; the audio clock may stand still meanwhile.
  const busy = performance.now()
  warm(
    first.tracks.flatMap((t) => {
      const track = song.tracks[t]
      if (!track || track.kind === 'drums' || isBass(track)) return []
      return [...new Set(order)].flatMap((b) =>
        (track.bars[b] ?? []).flatMap((x) => x.notes.map((n) => n.midi)),
      )
    }),
  )
  const bars: ScheduledBar[] = []
  /** A step's start, counted from the top of the order: read off the timeline, so a long song never drifts. */
  const startOf = (step: number) => {
    const last = r.line.at(-1)!
    return Math.floor(step / r.line.length) * (last.start + last.length) + lineAt(r, step).start
  }
  const lead = first.countIn ? lineAt(r, from).length : 0
  const begin = ctx.currentTime + 0.1 + (performance.now() - busy) / 1000
  /** When the top of the order would have started at this speed. */
  let zero = begin + lead - startOf(from)
  let step = from
  let voicing: number[] = []
  let end = Infinity

  // A bar is worked out when it is due, and its sounds are made as theirs comes: a busy bar all at once is a hiccup.
  let queue: { when: number; make: () => void }[] = []
  const put = (index: number, time: number, length: number, events: SongEvent[]) => {
    const keys = r.play.song.style ? STYLES[r.play.song.style].keys.sound : 'ep'
    for (const e of events.sort((a, b) => a.at - b.at))
      queue.push({ when: time + e.at, make: () => sound(e, time + e.at, bus, keys) })
    bars.push({ index, time, length })
  }
  if (first.countIn) put(-1, begin, lead, countInBar(r))

  const plan = (to: number) => {
    for (let time; end === Infinity && (time = zero + startOf(step)) < to; step++) {
      const play = get()
      if (play.speed !== r.play.speed || play.song.bpm !== r.play.song.bpm) {
        r = { ...r, line: timeline(play.song, order, play.speed) }
        zero = time - startOf(step)
      }
      r = { ...r, play }
      if (step > from && step % order.length === 0 && !play.loop) {
        end = time
        return
      }
      const next = songBar(r, step, voicing)
      voicing = next.voicing
      put(step, time, lineAt(r, step).length, next.events)
    }
  }
  const stopClock = startClock((_from, to) => {
    plan(to)
    const due = queue.findIndex((e) => e.when >= to)
    const now = due < 0 ? queue : queue.slice(0, due)
    queue = due < 0 ? [] : queue.slice(due)
    for (const e of now) e.make()
  })
  return {
    bars,
    spot: (now) => {
      // The last sounds die away before the bus is cut.
      if (now >= end + 0.35) return 'over'
      const at = bars.findLast((b) => b.time <= now)
      if (!at) return null
      const bar = at.index < 0 ? -1 : lineAt(r, at.index).bar
      const ticks = barTicks(song.bars[bar < 0 ? order[from]! : bar]!)
      return { step: at.index, bar, tick: Math.min(1, (now - at.time) / at.length) * ticks }
    },
    stop: () => {
      stopClock()
      cutBus(bus)
    },
  }
}
