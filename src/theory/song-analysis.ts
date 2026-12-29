// What a song is made of: its key, the chords from outside it, and where each section sits on the neck.
import { Note } from 'tonal'
import { bluesBoxes, pentatonicBoxes, scalePositions } from './caged'
import { chord, QUALITIES, type QualityId } from './chords'
import { midiAt, TUNINGS, type NeckOptions } from './fretboard'
import { degreeBetween, degreeToInterval } from './intervals'
import { spellFrom } from './licks'
import { chordFunctions, realize, renumber, type RealizedChord } from './numbers'
import { recount } from './song-chart'
import { MAJOR_KEYS, modeChanges, parallelMinor, relativeMinor, scale, SCALES, type ScaleId } from './scales'
import {
  barBefore,
  barTicks,
  chordAt,
  playOrder,
  QUARTER,
  sectionsOf,
  type Section,
  type Song,
  type SongChord,
  type SongTrack,
} from './song'
import type { Degree, Key, Tuning } from './types'

const mod = (n: number) => ((n % 12) + 12) % 12
const chroma = (note: string) => Note.chroma(note)!
const chromas = (root: string, id: ScaleId) => new Set(scale(root, id).map((n) => chroma(n.note)))
const plainScale = (key: Key): ScaleId => (key.mode === 'major' ? 'major' : 'natural-minor')
const keyName = (key: Key) => `${key.tonic} ${key.mode}`
const has = (q: QualityId, ...degrees: Degree[]) =>
  degrees.every((d) => (QUALITIES[q].formula as Degree[]).includes(d))
/** A dominant's sound: a major 3rd under a b7. */
const isDominant = (q: QualityId) => has(q, '3', 'b7')

/** Notes that sound a pitch, by time: ticks from the start of their bar. */
interface Sounding {
  at: number
  dur: number
  /** What is heard: a bend's target. */
  midi: number
  /** The root of the bare 5th (a power chord, either way up) it is struck in. */
  fifth?: number
}

/** The root of two notes a 5th or a 4th apart. */
const fifthRoot = (midis: readonly number[]) => {
  const pcs = [...new Set(midis.map(mod))]
  return pcs.length === 2 ? pcs.find((pc) => pcs.includes(mod(pc + 7))) : undefined
}

/** The pitches a written bar sounds, all its tracks together. */
const pitches = (tracks: readonly SongTrack[], bar: number): Sounding[] =>
  tracks
    .filter((t) => t.kind !== 'drums')
    .flatMap((t) => t.bars[bar] ?? [])
    .flatMap(({ at, dur, notes }) => {
      const midis = notes.filter((n) => !n.tech.includes('mute')).map((n) => n.midi + (n.bend ?? 0))
      const fifth = fifthRoot(midis)
      return midis.map((midi) => ({ at, dur, midi, fifth }))
    })

// The key

const CANDIDATES: readonly Key[] = [
  ...MAJOR_KEYS.map((tonic): Key => ({ tonic, mode: 'major' })),
  ...MAJOR_KEYS.map((k): Key => ({ tonic: relativeMinor(k), mode: 'minor' })),
]

/** How much of a tune each of the 12 degrees usually carries, from the tonic up; minor allows for its b7 and its 7. */
const PROFILE: Record<Key['mode'], readonly number[]> = {
  major: [5, 0.5, 3.5, 1.5, 4.5, 3.5, 1.5, 4.5, 1, 3.5, 2, 3.5],
  minor: [5, 0.5, 3, 4.5, 1, 3.5, 1.5, 4.5, 3, 1.5, 3.5, 2],
}

/** How well a chord from outside the scale still belongs, by its degree in semitones and its 3rd; 0 when not listed. */
const GUEST: Record<Key['mode'], Record<string, number>> = {
  major: {
    // A blues or rock 1 and 4 with a b7, the b7 chord, then the borrowed ones and the secondary dominants.
    '0dom': 0.7,
    '5dom': 0.7,
    '10maj': 0.7,
    '10maj7': 0.4,
    '3maj': 0.4,
    '3maj7': 0.4,
    '8maj': 0.4,
    '8maj7': 0.4,
    '5min': 0.4,
    '7min': 0.4,
    '2maj': 0.4,
    '4maj': 0.4,
    '9maj': 0.4,
    '2dom': 0.4,
    '4dom': 0.4,
    '9dom': 0.4,
  },
  minor: {
    '7maj': 1,
    '7dom': 1,
    '11dim': 1,
    '5maj': 0.7,
    '5dom': 0.7,
    '2min': 0.4,
    '0maj': 0.3,
    '0maj7': 0.3,
    '0dom': 0.3,
    '8dom': 0.4,
  },
}

interface Heard {
  root: number
  /** `maj7` leads nowhere: it is no 5. */
  kind: 'maj' | 'maj7' | 'dom' | 'min' | 'dim' | 'open'
  tones: number[]
  dur: number
}

const kindOf = (q: QualityId): Heard['kind'] =>
  has(q, 'b3')
    ? has(q, 'b5')
      ? 'dim'
      : 'min'
    : isDominant(q)
      ? 'dom'
      : has(q, '3', '7')
        ? 'maj7'
        : has(q, '3')
          ? 'maj'
          : 'open'

/** The chords as they are played, with how long each lasts; `carry` lets a chord go on through bars without one. */
function heardChords(song: Song, order: readonly number[], carry: boolean): Heard[] {
  const out: Heard[] = []
  for (const i of order) {
    const bar = song.bars[i]!
    const end = barTicks(bar)
    const first = bar.chords[0]?.at ?? end
    if (carry && !bar.silent && out.length) out.at(-1)!.dur += first
    bar.chords.forEach((c, k) => {
      const root = chroma(Note.transpose(song.key.tonic, degreeToInterval(c.degree)))
      const tones = chord('C', c.quality).notes.map((n) => mod(root + chroma(n.note)))
      out.push({ root, tones, kind: kindOf(c.quality), dur: (bar.chords[k + 1]?.at ?? end) - c.at })
    })
  }
  return out
}

/** The chords' case for a key: how many fit, how long home sounds, where they start and end, and what resolves. */
function chordCase(chords: readonly Heard[], key: Key): number {
  const tonic = chroma(key.tonic)
  const own = chromas(key.tonic, plainScale(key))
  const blues = key.mode === 'major' && chords.every((c) => c.kind === 'dom')
  const home = (c: Heard) =>
    c.root === tonic && (key.mode === 'major' ? ['maj', 'maj7', 'dom'].includes(c.kind) : c.kind === 'min')
  const fit = (c: Heard) => {
    const up = mod(c.root - tonic)
    if (c.tones.every((t) => own.has(t))) return 1
    if (up === 7 && c.kind === 'dom') return 1
    if (blues && (up === 0 || up === 5)) return 1
    return GUEST[key.mode][up + c.kind] ?? 0
  }
  const total = chords.reduce((sum, c) => sum + c.dur, 0)
  const share = (f: (c: Heard) => number) => chords.reduce((sum, c) => sum + f(c) * c.dur, 0) / total
  // The 5 going home; a chart loops, so its last chord may lead to its first.
  const resolves = chords.filter((c, i) => {
    const next = chords[(i + 1) % chords.length]!
    return mod(c.root - tonic) === 7 && (c.kind === 'maj' || c.kind === 'dom') && home(next)
  }).length
  return (
    8 * share(fit) +
    share((c) => (home(c) ? 1 : 0)) +
    (chords.some(home) ? 1.5 : 0) +
    (home(chords[0]!) ? 1 : 0) +
    (home(chords.at(-1)!) ? 0.6 : 0) +
    (resolves ? 1 : 0)
  )
}

/** How alike two lists of 12 are, from -1 to 1. */
function likeness(a: readonly number[], b: readonly number[]): number {
  const mean = (x: readonly number[]) => x.reduce((s, v) => s + v, 0) / 12
  const [ma, mb] = [mean(a), mean(b)]
  const dot = (x: readonly number[], mx: number, y: readonly number[], my: number) =>
    x.reduce((s, v, i) => s + (v - mx) * (y[i]! - my), 0)
  return dot(a, ma, b, mb) / Math.sqrt(dot(a, ma, a, ma) * dot(b, mb, b, mb)) || 0
}

/**
 * The likeliest keys, best first. `sure` is each one's share of the evidence (all 24 keys add up to 1): near 1 for a
 * cadence at home, about a half where a key and its relative minor fit alike, 0 when nothing sounds.
 */
export function detectKeys(song: Song): { key: Key; sure: number }[] {
  const order = playOrder(song.bars)
  const charted = song.bars.some((b) => b.chords.length)
  const read = charted ? song : nameChords(song)
  const chords = heardChords(read, order, charted)
  /** How much of the song has a chord to go by; the notes speak for the rest. */
  const named = charted ? 1 : order.filter((i) => read.bars[i]!.chords.length).length / order.length || 0

  const weights = Array<number>(12).fill(0)
  const bars = order.map((i) => pitches(song.tracks, i)).filter((b) => b.length)
  for (const n of bars.flat()) weights[mod(n.midi)]! += n.dur
  if (!chords.length && !bars.length) return [{ key: song.key, sure: 0 }]
  // Under four bars of notes say little, however well they fit.
  const enough = charted ? 1 : Math.min(1, bars.length / 4)
  /** The lowest of the notes that start first in the tune, and of those that end it. */
  const edge = (bar: Sounding[] | undefined, far: (n: Sounding) => number) => {
    const at = Math.min(...(bar ?? []).map(far))
    return mod(Math.min(...(bar ?? []).filter((n) => far(n) === at).map((n) => n.midi)))
  }
  const first = edge(bars[0], (n) => n.at)
  const last = edge(bars.at(-1), (n) => -(n.at + n.dur))

  const scored = CANDIDATES.map((key) => {
    const tonic = chroma(key.tonic)
    const profile = weights.map((_, pc) => PROFILE[key.mode][mod(pc - tonic)]!)
    const notes = (first === tonic ? 0.4 : 0) + (last === tonic ? 1.2 : 0)
    return {
      // His own spelling of a key stays: Gb is not renamed F#.
      key: tonic === chroma(song.key.tonic) && key.mode === song.key.mode ? song.key : key,
      score:
        enough *
        ((chords.length ? named * chordCase(chords, key) : 0) +
          (10 - 7 * named) * likeness(weights, profile) +
          (1 - named) * notes),
    }
  }).sort((a, b) => b.score - a.score)
  const share = scored.map((s) => Math.exp(s.score - scored[0]!.score))
  const total = share.reduce((a, b) => a + b, 0)
  return scored
    .map(({ key }, i) => ({ key, sure: share[i]! / total }))
    .filter(({ sure }, i) => !i || sure >= 0.05)
}

// Chords from what is played

/** The chords worth naming from their notes. `low`: only with the root in the bass, as its notes also name another chord. */
const NAMED = (
  [
    ['maj'],
    ['min'],
    ['7'],
    ['m7'],
    ['maj7'],
    ['dim'],
    ['m7b5'],
    ['sus4', 'low'],
    ['sus2', 'low'],
    ['6', 'low'],
    ['aug', 'low'],
    ['dim7', 'low'],
  ] as [QualityId, 'low'?][]
).map(([quality, low]) => ({
  quality,
  low,
  tones: chord('C', quality).notes.map((n, i) => ({
    up: chroma(n.note),
    fifth: n.degree === '5',
    extra: i > 2,
  })),
}))

interface Named {
  root: number
  quality: QualityId
  bass: number
  score: number
}

const has3rd = (c: Named) => has(c.quality, '3') || has(c.quality, 'b3')

/** The chord some notes make between two ticks, when it is clear: every tone it needs is there and little else is. */
function nameChord(notes: readonly Sounding[], from: number, to: number): Named | undefined {
  const inside = notes
    .map((n) => ({
      ...n,
      start: Math.max(n.at, from),
      length: Math.min(n.at + n.dur, to) - Math.max(n.at, from),
    }))
    .filter((n) => n.length > 0)
  // Bare 5ths on two roots are a riff, though together they would spell a 7th chord.
  if (!inside.length || new Set(inside.flatMap((n) => n.fifth ?? [])).size > 1) return undefined
  const weight = Array<number>(12).fill(0)
  for (const n of inside) weight[mod(n.midi)]! += n.length
  const total = weight.reduce((a, b) => a + b, 0)
  // The bass is what the first beat puts lowest: later low notes walk or alternate.
  const start = Math.min(...inside.map((n) => n.start))
  const bass = mod(Math.min(...inside.filter((n) => n.start < start + QUARTER).map((n) => n.midi)))

  // A lone line names a chord only by spelling all of it out, and never a diminished one: it is more often a tune.
  const line = [...inside].sort((x, y) => x.start - y.start)
  const alone = line.every((n, i) => !i || line[i - 1]!.start + line[i - 1]!.length <= n.start)

  let best: Named | undefined
  for (let root = 0; root < 12; root++)
    for (const { quality, low, tones } of NAMED) {
      if ((low && bass !== root) || (alone && has(quality, 'b5'))) continue
      // In a bar of 4/4 a third of a beat is enough for a triad's tones; a 7th needs most of a beat and a 6th more than
      // one, or they only pass. Over its root a 5th may be missing, but not a minor
      // triad's: B and D alone are a Bm or a G/B.
      const least = (extra: boolean) => (to - from) * (extra ? (low ? 0.3 : 0.2) : 0.08)
      const missing = tones.filter((t) => weight[mod(root + t.up)]! < least(t.extra))
      if (
        missing.length &&
        (alone || low || quality === 'min' || bass !== root || missing.some((t) => !t.fifth))
      )
        continue
      const cover = tones.reduce((sum, t) => sum + weight[mod(root + t.up)]!, 0) / total
      if (cover < 0.8 - 1e-9) continue
      // A chord with a 3rd that holds as many of the notes goes before a suspended one.
      const suspended = quality.startsWith('sus') ? 0.2 : 0
      const score = cover + (bass === root ? 0.15 : 0) - 0.03 * (tones.length - 3) - suspended
      if (!best || score > best.score) best = { root, quality, bass, score }
    }
  return best
}

/** Every bar with the chords its notes make: one a bar, two when the halves clearly differ; silent where it isn't clear. */
function nameChords(song: Song): Song {
  const { tonic } = song.key
  const degree = (pc: number) => spellFrom(tonic, pc, plainScale(song.key)).degree
  const write = (c: Named, at: number): SongChord => ({
    degree: degree(c.root),
    quality: c.quality,
    ...(c.bass !== c.root && { bass: degree(c.bass) }),
    at,
  })
  /** The chord that goes on after each bar. */
  const ringing: (Named | undefined)[] = []
  return {
    ...song,
    bars: song.bars.map((bar, i) => {
      const notes = pitches(song.tracks, i)
      const end = barTicks(bar)
      const half = end / 2
      const whole = nameChord(notes, 0, end)
      const [a, b] = bar.time[0] % 2 ? [] : [nameChord(notes, 0, half), nameChord(notes, half, end)]
      const apart =
        a &&
        b &&
        a.root !== b.root &&
        has3rd(a) &&
        has3rd(b) &&
        (a.score + b.score) / 2 >= (whole?.score ?? 0)
      const named = apart ? [a, b] : [whole ?? a].filter((c) => c !== undefined)
      const last = named.at(-1)
      const on = last ?? ringing[barBefore(song.bars, i)]
      ringing[i] = on
      const tones = on ? chord('C', on.quality).notes.map((n) => mod(chroma(n.note) + on.root)) : []
      const time = (list: Sounding[]) => list.reduce((sum, n) => sum + n.dur, 0)
      const fits = time(notes.filter((n) => tones.includes(mod(n.midi)))) >= 0.8 * time(notes)
      return {
        ...bar,
        chords: named.map((c, k) => write(c, k * half)),
        ...(!last && !fits && { silent: true }),
      }
    }),
  }
}

/**
 * A song whose file names no chords, with the ones its tracks play: one a bar, two when the halves clearly differ,
 * none where it isn't clear: the chord before goes on if the notes fit it, else the bar is N.C. A song that names its
 * chords stays as it is, and so does a tune or a solo, where under half the bars that sound make a chord: N.C. over the
 * rest would say that the music has none.
 * shortcut: bare 5ths and riffs get no chord, as nothing in them says major or minor; add a 5 chord to the qualities
 * when his songs need it.
 */
export function detectChords(song: Song): Song {
  if (song.bars.some((b) => b.chords.length)) return song
  const read = nameChords(song)
  const sounding = read.bars.filter((_, i) => pitches(song.tracks, i).length)
  const clear = sounding.filter((b) => !b.silent).length
  return clear && 2 * clear >= sounding.length ? read : song
}

// Chords from outside the key

export interface ChordNote {
  /** The chord's bar and its place in the bar's `chords`. */
  bar: number
  chord: number
  /** Borrowed from the parallel key, the 5 of another chord, or neither. */
  kind: 'borrowed' | 'secondary' | 'outside'
  /** In a few words: "borrowed from G minor", "the 5 of the 2". */
  words: string
}

/** A blues: the chords on its 1 are dominant 7ths, all of them, or most (a plain one to end on) with one on its 4 too. */
const isBlues = (chords: readonly SongChord[]) => {
  const sevenths = (degree: Degree) => {
    const on = chords.filter((c) => c.degree === degree)
    return on.length ? on.filter((c) => isDominant(c.quality)).length / on.length : 0
  }
  return sevenths('1') === 1 || (sevenths('1') > 0.5 && sevenths('4') > 0.5)
}

const within = (c: RealizedChord, root: string, id: ScaleId) => {
  const notes = chromas(root, id)
  return chord(c.root, c.quality).notes.every((n) => notes.has(chroma(n.note)))
}

/** Other scales on the same tonic a chord may come from, once the key and its parallel don't have it. */
const COUSINS = ['mixolydian', 'dorian', 'lydian', 'phrygian'] as const satisfies ScaleId[]

/**
 * The chords that aren't the key's own, judged by where they go when the song is played through. Their words count from
 * the song's tonic, or from another (`from`) when the screen numbers a minor key from its relative major.
 */
export function outsideChords(song: Song, from = song.key.tonic): ChordNote[] {
  const { key } = song
  const minor = key.mode === 'minor'
  const blues = isBlues(song.bars.flatMap((b) => [...b.chords]))
  const parallel: Key = { tonic: key.tonic, mode: minor ? 'major' : 'minor' }
  const inMinor = (c: RealizedChord, up: number) =>
    within(c, key.tonic, 'natural-minor') ||
    ((up === 7 || up === 11) && within(c, key.tonic, 'harmonic-minor'))
  const inKey = (c: RealizedChord, mode: Key['mode'], up: number) =>
    mode === 'major' ? within(c, key.tonic, 'major') : inMinor(c, up)
  /** A chord root's number, as the words count. */
  const number = (root: string) => {
    const degree = degreeBetween(key.tonic, root)
    return renumber([[{ degree, quality: 'maj' }]], key.tonic, from)[0]![0]!.degree
  }
  const targets = realize(
    SCALES[plainScale(key)].formula
      .filter((d) => d !== (minor ? '2' : '7'))
      .map((degree) => ({ degree, quality: 'maj' })),
    key.tonic,
  ).map((c) => chroma(c.root))

  // As played, a repeated chord once: a chord is judged by the different one it goes to.
  const played: { chord: RealizedChord; at: Set<string> }[] = []
  for (const bar of playOrder(song.bars))
    song.bars[bar]!.chords.forEach((c, i) => {
      const r = realize([c], key.tonic)[0]!
      const last = played.at(-1)
      if (last?.chord.symbol === r.symbol) last.at.add(`${bar} ${i}`)
      else played.push({ chord: r, at: new Set([`${bar} ${i}`]) })
    })
  const moves = chordFunctions(
    played.map((p) => p.chord),
    key,
  )

  const say = (
    c: RealizedChord,
    note: (typeof moves)[number]['note'],
  ): Omit<ChordNote, 'bar' | 'chord'> | null => {
    const up = mod(chroma(c.root) - chroma(key.tonic))
    const dom = isDominant(c.quality)
    // The key's own 5 may be colored (b9, #9, +), and a blues has a b7 on its 1 and 4.
    const colored = up === 7 ? dom || c.quality === 'aug' : dom && blues && (up === 0 || up === 5)
    if (inKey(c, key.mode, up) || colored) return null
    const target = Note.transpose(c.root, '4P')
    // A 1 or a 4 with a b7 may just be colored that way: it is another chord's 5 only when it goes there.
    if (
      targets.includes(chroma(target)) &&
      (note === 'target' || (dom && up !== 0 && up !== 5)) &&
      has(c.quality, '3')
    )
      return { kind: 'secondary', words: `the 5 of the ${number(target)}` }
    if (inKey(c, parallel.mode, up)) return { kind: 'borrowed', words: `borrowed from ${keyName(parallel)}` }
    if (note === 'leading')
      return { kind: 'secondary', words: `leads up to the ${number(Note.transpose(c.root, '2m'))}` }
    if (note === 'tritone')
      return { kind: 'outside', words: `a half step above the ${number(Note.transpose(c.root, '-2m'))}` }
    const cousin = COUSINS.find((id) => within(c, key.tonic, id))
    const words = cousin ? `from ${key.tonic} ${SCALES[cousin].name}` : `outside ${keyName(key)}`
    return { kind: 'outside', words }
  }

  const found = new Map<string, Omit<ChordNote, 'bar' | 'chord'>>()
  played.forEach(({ chord: c, at }, i) => {
    const said = say(c, moves[i]!.note)
    // Heard in two places, the one that leads somewhere says more.
    if (said) for (const p of at) if (!found.has(p) || said.kind === 'secondary') found.set(p, said)
  })
  return [...found]
    .map(([place, said]) => {
      const [bar = 0, i = 0] = place.split(' ').map(Number)
      return { bar, chord: i, ...said }
    })
    .sort((a, b) => a.bar - b.bar || a.chord - b.chord)
}

// A scale and a place for each section

export interface SectionScale {
  section: Section
  /** The key this section moves to, where it leaves the song's. */
  key?: Key
  /** Measured from the tonic of its key. */
  tonic: string
  scale: ScaleId
  /** Where it lies: the frets it covers, and the position in words ("box 1"). */
  window: [number, number]
  place: string
  /** Why this one, in a few words. */
  why: string
}

/** The scales a section may take, the simplest first. */
const CHOICES: Record<Key['mode'] | 'blues', readonly ScaleId[]> = {
  major: ['major-pentatonic', 'major', 'mixolydian', 'lydian', 'major-blues', 'blues'],
  minor: [
    'minor-pentatonic',
    'natural-minor',
    'dorian',
    'blues',
    'harmonic-minor',
    'melodic-minor',
    'phrygian',
  ],
  blues: ['blues', 'major-blues', 'mixolydian'],
}
const MODES: Record<Key['mode'], readonly ScaleId[]> = {
  major: ['mixolydian', 'lydian'],
  minor: ['dorian', 'phrygian'],
}
/** A melody needs this many notes to have a say, and this much of it in a scale to be on it. */
const ENOUGH = 4
const ON_IT = 0.9

const listed = (words: readonly string[]) =>
  words.length > 1 ? `${words.slice(0, -1).join(', ')} and ${words.at(-1)}` : words[0]!

/** A bass has no string near a guitar's top ones. */
const isGuitar = (t: SongTrack) => t.kind === 'strings' && !!t.tuning && midiAt(t.tuning, 1, 0) >= 55
const isBass = (t: SongTrack) => t.kind === 'strings' && !isGuitar(t)

interface Place {
  window: [number, number]
  words: string
}

/** The scale's boxes (5 or 6 notes) or CAGED positions, lowest first. */
function placesOf(tonic: string, id: ScaleId, opts: NeckOptions): Place[] {
  const kind = SCALES[id].tonic
  const size = SCALES[id].formula.length
  const boxes =
    size === 5
      ? pentatonicBoxes(tonic, kind, opts)
      : id === 'blues' || id === 'major-blues'
        ? bluesBoxes(tonic, kind, opts)
        : null
  const shapes = boxes
    ? boxes.map((b) => ({ notes: b.notes, words: `box ${b.number}` }))
    : scalePositions(tonic, id, opts).map((p) => ({ notes: p.notes, words: `${p.letter} shape` }))
  return shapes
    .map(({ notes, words }): Place => {
      const frets = notes.map((n) => n.fret)
      return { window: [Math.min(...frets), Math.max(...frets)], words }
    })
    .sort((a, b) => a.window[0] - b.window[0])
}

/** The intervals between the top six strings, which the boxes are drawn on. */
const steps = (t: Tuning) => {
  const [low, ...rest] = t.strings.slice(-6).map((s) => Note.midi(s)!)
  return rest.map((m) => m - low!).join()
}
const isStandard = (t: Tuning) => steps(t) === steps(TUNINGS.standard)

/** Where a guitar part lies between two bars: the place that holds most of it, or plain frets when none does. */
function placeOfPart(track: SongTrack, { from, to }: Section, tonic: string, id: ScaleId): Place | null {
  const tuning = track.tuning!
  const capo = track.capo ?? 0
  const frets = track.bars
    .slice(from, to)
    .flat()
    .flatMap((b) => b.notes.map((n) => ({ fret: n.midi - midiAt(tuning, n.string, 0), dur: b.dur })))
  if (!frets.length) return null
  // Open strings ring anywhere: they place the hand only when nothing is fretted.
  const fretted = frets.filter((f) => f.fret > capo)
  const part = fretted.length ? fretted : frets
  const total = part.reduce((sum, f) => sum + f.dur, 0)
  const middle = part.reduce((sum, f) => sum + f.fret * f.dur, 0) / total
  const held = ([lo, hi]: Place['window']) =>
    part.reduce((sum, f) => sum + (f.fret >= lo && f.fret <= hi ? f.dur : 0), 0) / total
  const off = ([lo, hi]: Place['window']) => Math.abs((lo + hi) / 2 - middle)
  const best = (places: Place[]) =>
    places.reduce<Place | null>((a, b) => {
      const more = a ? held(b.window) - held(a.window) : 1
      return more > 1e-9 || (Math.abs(more) <= 1e-9 && off(b.window) < off(a!.window)) ? b : a
    }, null)

  const shape = isStandard(tuning) ? best(placesOf(tonic, id, { tuning, capo })) : null
  if (shape && held(shape.window) >= 0.6) return shape
  const lows = [...new Set(part.map((f) => f.fret))].sort((a, b) => a - b)
  const hand = best(lows.map((lo): Place => ({ window: [lo, lo + 4], words: '' })))!
  const inHand = lows.filter((f) => f >= hand.window[0] && f <= hand.window[1])
  const window: Place['window'] = [inHand[0]!, inHand.at(-1)!]
  const [lo, hi] = window.map((f) => f - capo)
  return { window, words: lo === hi ? `fret ${lo}` : `frets ${lo} to ${hi}` }
}

const chordsIn = (song: Song, { from, to }: Section) =>
  song.bars.slice(from, to).flatMap((b) => [...b.chords])
const inside =
  ({ from, to }: Section) =>
  ({ bar }: { bar: number }) =>
    bar >= from && bar < to

/** A section's own key, heard on its own, has to be this sure. */
const MOVED = 0.6

/** The key a section moves to: half its chords or more are strangers in the song's key, and at home together in another. */
function movedTo(song: Song, section: Section, outside: readonly ChordNote[]): Key | undefined {
  const { from, to } = section
  const strangers = outside.filter((n) => inside(section)(n) && n.kind !== 'secondary').length
  const bars = song.bars.slice(from, to)
  if (bars.length === song.bars.length || !strangers || 2 * strangers < bars.flatMap((b) => b.chords).length)
    return undefined
  const tracks = song.tracks.map((t) => ({ ...t, bars: t.bars.slice(from, to) }))
  const [best] = detectKeys({ ...song, bars, tracks })
  return best!.sure >= MOVED && keyName(best!.key) !== keyName(song.key) ? best!.key : undefined
}

/** The scale for one section, and why. */
function scaleFor(song: Song, section: Section, outside: readonly ChordNote[], blues: boolean) {
  const { key } = song
  const bars = song.bars.slice(section.from, section.to)
  const carried = bars[0]?.chords[0]?.at === 0 ? undefined : chordAt(song.bars, section.from)
  const chords = [...(carried ? [carried] : []), ...bars.flatMap((b) => [...b.chords])]
  const strange = outside.filter(inside(section))
  const sevenths = ['1', '4', '5'].filter((d) => chords.some((c) => c.degree === d && isDominant(c.quality)))
  const isBluesHere = blues && sevenths.length > 1

  // A dominant on its way somewhere says nothing about the scale of the section.
  const passing = new Set(
    strange.filter((n) => n.kind === 'secondary').map((n) => song.bars[n.bar]!.chords[n.chord]),
  )
  const settled = realize(
    chords.filter((c) => !passing.has(c) && !(c.degree === '5' && has(c.quality, '3'))),
    key.tonic,
  )
  const allIn = (id: ScaleId) => settled.every((c) => within(c, key.tonic, id))
  const mode = allIn(plainScale(key)) ? undefined : MODES[key.mode].find(allIn)
  const choices = CHOICES[isBluesHere ? 'blues' : key.mode]
  const byChords = isBluesHere ? 'blues' : (mode ?? choices[0]!)

  // The melody: single notes and double stops, not strums or the bass.
  const lines = song.tracks
    .filter((t) => !isBass(t))
    .map((t) => ({ ...t, bars: t.bars.map((bar) => bar.filter((b) => b.notes.length <= 2)) }))
  const melody = bars.flatMap((_, i) => pitches(lines, section.from + i))
  const total = melody.reduce((sum, n) => sum + n.dur, 0)
  const on = (id: ScaleId) => {
    const notes = chromas(key.tonic, id)
    return melody.reduce((sum, n) => sum + (notes.has(mod(n.midi)) ? n.dur : 0), 0) / total
  }

  if (melody.length >= ENOUGH) {
    if (on(byChords) >= ON_IT) {
      const all = on(byChords) > 1 - 1e-9
      return { id: byChords, why: all ? 'the melody stays on it' : 'most of the melody is on it' }
    }
    const id = choices.reduce((a, b) => (on(b) > on(a) + 1e-9 ? b : a))
    const plain = SCALES[choices[0]!].formula as Degree[]
    const used = (SCALES[id].formula as Degree[]).filter((d) => {
      const pc = chroma(Note.transpose(key.tonic, degreeToInterval(d)))
      return !plain.includes(d) && melody.some((n) => mod(n.midi) === pc)
    })
    return { id, why: used.length ? `the melody uses the ${listed(used)}` : 'most of the melody is on it' }
  }
  if (isBluesHere) return { id: byChords, why: `dominant 7ths on the ${listed(sevenths)}: a blues` }
  if (mode) {
    const [sign] = modeChanges(plainScale(key), mode)
    const pc = chroma(Note.transpose(key.tonic, degreeToInterval(sign!)))
    const by = settled.find((c) => chord(c.root, c.quality).notes.some((n) => chroma(n.note) === pc))!
    return { id: mode, why: `${by.symbol} brings in the ${sign}` }
  }
  const home = keyName(key)
  const why = !chords.length
    ? `home in ${home}`
    : !strange.length
      ? `all its chords are in ${home}`
      : strange.length * 2 < chords.length
        ? `most of its chords are in ${home}`
        : `the notes of home, ${home}, through the chords from outside`
  return { id: byChords, why }
}

/**
 * A scale and a place on the neck for each section: where its guitar part lies, or, without one, the position nearest
 * the section before (or the next one that has a part), else box 1. `opts` is the neck a chart without tracks is played on.
 */
export function sectionScales(song: Song, opts: NeckOptions = {}): SectionScale[] {
  const read = detectChords(song)
  const outside = outsideChords(read)
  const blues = isBlues(read.bars.flatMap((b) => [...b.chords]))
  const guitars = song.tracks.filter(isGuitar)
  const rows = sectionsOf(song.bars).map((section) => {
    const key = movedTo(read, section, outside)
    const there = key && recount(read, key)
    const { id, why } = there
      ? scaleFor(there, section, outsideChords(there), isBlues(chordsIn(there, section)))
      : scaleFor(read, section, outside, blues)
    const home = (key ?? song.key).tonic
    const tonic = SCALES[id].tonic === 'minor' ? parallelMinor(home) : home
    const part = guitars.reduce<Place | null>((p, t) => p ?? placeOfPart(t, section, tonic, id), null)
    return { section, ...(key && { key }), tonic, scale: id, why, part }
  })
  let near: Place | null = null
  return rows.map(({ part, ...row }, i) => {
    if (!part) {
      const places = placesOf(row.tonic, row.scale, opts)
      const by: Place | null = near ?? rows.slice(i).find((r) => r.part)?.part ?? null
      const home = places.find((p) => p.words === 'box 1' || p.words === 'E shape') ?? places[0]!
      near = by
        ? places.reduce((a, b) =>
            Math.abs(b.window[0] - by.window[0]) < Math.abs(a.window[0] - by.window[0]) ? b : a,
          )
        : home
    } else near = part
    return { ...row, window: near.window, place: near.words }
  })
}
