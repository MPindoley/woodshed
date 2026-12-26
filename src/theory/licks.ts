// Licks: original phrases written as tab in a home key and position, kept as degrees so they move anywhere.
// Phase 7 shared types (CLAUDE.md 2026-12-22). The parser, re-fingering and catalog build on these.
import { Interval, Note } from 'tonal'
import { QUALITIES } from './chords'
import { CHROMATIC } from './ear'
import { midiAt, neck, TUNINGS } from './fretboard'
import { degreeToInterval } from './intervals'
import { parseNashville, type NumberChord } from './numbers'
import { SCALES, type ScaleId } from './scales'
import type { Degree } from './types'

export type LickStyle = 'blues' | 'mayer' | 'funk' | 'country' | 'neo-soul'

/** What a note does, from the tab's marks: `b` bend, `r` release, `h` `p` legato, `/` `\` slides, `~` vibrato, `x` muted. */
export type NoteTech = 'bend' | 'release' | 'hammer' | 'pull' | 'slide-up' | 'slide-down' | 'vibrato' | 'mute'

/** A lick's techniques as tags; each maps to a Technique Lab drill. */
export type LickTechnique =
  'bend' | 'vibrato' | 'legato' | 'slide' | 'double-stop' | 'rake' | 'hybrid' | 'mute'

/** One played note of a lick, in its home key and position. */
export interface LickNote {
  /** 1 = high E … 6 = low E. */
  string: number
  fret: number
  midi: number
  /** Spelled note and its degree from the lick's tonic. */
  note: string
  degree: Degree
  /** Start, in grid steps from the lick's first column. */
  at: number
  /** Length in grid steps. */
  dur: number
  /** The marks on this note, in order (`7b9~` = bend then vibrato). */
  tech: NoteTech[]
  /** A bend's target in semitones above the fretted pitch (`7b9` = 2). */
  bend?: number
}

export interface Lick {
  /** Stable id, kebab-case: saved attempts (`lick-<id>-<step>`) and review cards (`lick:<id>`) use it. */
  id: string
  title: string
  style: LickStyle
  /** The tonic the tab is written in (its home key), e.g. 'A'. */
  tonic: string
  scale: ScaleId
  /** Plain-text tab: six lines, high E first, 3 characters per grid step (see `parseTab`). */
  tab: string
  /** Grid steps per beat: 4 = 16ths (default), 3 = triplets (12/8 and shuffle feels). */
  perBeat?: 3 | 4
  techniques: readonly LickTechnique[]
  /** The chord it fits, in Nashville numbers relative to the tonic (`17` = the 1 dominant 7, `1-7`, `4`). */
  fits: string
  difficulty: 1 | 2 | 3
  /** The curriculum stage that draws it first (2–7). */
  stage: 2 | 3 | 4 | 5 | 6 | 7
  /** Matt's own lick (saved in Dexie), not the built-in catalog. */
  own?: boolean
}

// Tab text, on one fixed grid. Six lines, high E first; a line's name (`e|`) is optional and bar lines (`|`) are
// ignored. A step is 3 characters (a 16th, or a triplet 8th when `perBeat` is 3): step k is characters 3k to 3k+2, so
// the lines line up like ordinary tab, and after their names all six are the same length, a multiple of 3. A note
// starts on a step with its fret; its marks follow (`7b9r7`, `5~`, `7x`) and may run into later steps on its own line.
// `h p / \` sit anywhere between a note and the next one on its string: `10h12-` is two 16ths.

// shortcut: tabs and re-fingering assume standard tuning, which every lick is written in.
const TUNING = TUNINGS.standard
/** Re-fingering stays on a 22-fret neck; typed tab may reach 24. */
const LAST_FRET = neck().frets
const STEP = 3
const NAMES = ['e', 'B', 'G', 'D', 'A', 'E']
const SLUR_OF: Record<string, NoteTech> = { h: 'hammer', p: 'pull', '/': 'slide-up', '\\': 'slide-down' }
const SLUR_NAME: Partial<Record<NoteTech, string>> = {
  hammer: 'a hammer-on (h)',
  pull: 'a pull-off (p)',
  'slide-up': 'a slide up (/)',
  'slide-down': 'a slide down (\\)',
}
const MARKS: Record<NoteTech, (n: LickNote) => string> = {
  bend: (n) => `b${n.fret + n.bend!}`,
  release: (n) => `r${n.fret}`,
  vibrato: () => '~',
  mute: () => 'x',
  hammer: () => 'h',
  pull: () => 'p',
  'slide-up': () => '/',
  'slide-down': () => '\\',
}
const TOKEN = /(\d{1,2})((?:b\d{1,2}|r\d{0,2}|~|x)*)/y
const NOT_A_MARK = (c: string) => `"${c}" isn't a tab mark (b r h p / \\ ~ x).`

const isSlur = (t: NoteTech) => t in SLUR_NAME
const rises = (t: NoteTech) => t === 'hammer' || t === 'slide-up'
const mod = (n: number, m: number) => ((n % m) + m) % m
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)
const byTime = (a: LickNote, b: LickNote) => a.at - b.at || b.string - a.string
/** A note's fret and marks as tab, without its h p / \. */
const token = (n: LickNote) =>
  n.fret +
  n.tech
    .filter((t) => !isSlur(t))
    .map((t) => MARKS[t](n))
    .join('')
/** Characters a note takes on its line before the next note there may start (a dash or h p / \ parts digits). */
const room = (n: LickNote) => token(n).length + (/\d$/.test(token(n)) || n.tech.some(isSlur) ? 1 : 0)
/** Does the note before `n` on its string leave it too few steps to write that note's marks? */
const cramped = (notes: readonly LickNote[], n: LickNote) => {
  const prev = notes.findLast((x) => x.string === n.string && x.at < n.at)
  return !!prev && (n.at - prev.at) * STEP < room(prev)
}

/** A pitch's degree from the tonic (the scale's own name when the scale holds it, else the chromatic one), spelled. */
export function spellFrom(tonic: string, midi: number, scale?: ScaleId) {
  const off = mod(midi - Note.chroma(tonic)!, 12)
  const inScale = (d: Degree) => mod(Interval.semitones(degreeToInterval(d))!, 12) === off
  const degree = (scale && SCALES[scale].formula.find(inScale)) || CHROMATIC[off]!
  return { degree, note: Note.transpose(tonic, degreeToInterval(degree)) }
}

/** Does the note's h p / \ lead to the next note on its string, up or down as it says? `notes` sorted by time. */
function slurHolds(notes: readonly LickNote[], n: LickNote, slur: NoteTech) {
  const next = notes.find((x) => x.string === n.string && x.at > n.at)
  return !!next && (rises(slur) ? next.fret > n.fret : next.fret < n.fret)
}

/** Drops the h p / \ marks that no longer lead anywhere (after a cut or a re-fingering), sorted by time. */
export function tidySlurs(notes: readonly LickNote[]): LickNote[] {
  const sorted = [...notes].sort(byTime)
  return sorted.map((n) => {
    const slur = n.tech.find(isSlur)
    return !slur || slurHolds(sorted, n, slur) ? n : { ...n, tech: n.tech.filter((t) => t !== slur) }
  })
}

/**
 * The notes of a tab (see above), sorted by time and low string first, with degrees spelled from `tonic`. Throws an
 * error naming the line (and the typed column) of anything it can't read.
 */
export function parseTab(tab: string, tonic: string, scale?: ScaleId): LickNote[] {
  const typed = tab
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim())
  if (typed.length !== 6) throw new Error(`A tab has six lines, high E first; this one has ${typed.length}.`)
  // Each line without its name and bar lines, keeping every character's column in the typed line.
  const lines = typed.map((line) => {
    let text = ''
    const cols: number[] = []
    for (let i = /^\s*(?:[A-Ga-g][#b]?\s*)?\|?/.exec(line)![0].length; i < line.length; i++)
      if (line[i] !== '|') {
        text += line[i] === ' ' ? '-' : line[i]
        cols.push(i + 1)
      }
    return { text, cols }
  })
  const where = (li: number) => `Line ${li + 1} (${NAMES[li]} string)`
  function fail(li: number, i: number, why: string): never {
    throw new Error(`${where(li)}, column ${lines[li]!.cols[i]}: ${why}`)
  }
  const length = lines[0]!.text.length
  lines.forEach(({ text }, li) => {
    if (text.length !== length)
      throw new Error(
        `${where(li)} has ${text.length} characters after its name and line 1 has ${length}; ` +
          'all six lines need the same length.',
      )
  })
  if (length % STEP)
    throw new Error(
      `${where(0)} has ${length} characters after its name; a step is ${STEP} characters, ` +
        `so each line's length is a multiple of ${STEP}.`,
    )

  const notes: LickNote[] = []
  const typedAt = new Map<LickNote, [number, number]>()
  lines.forEach(({ text }, li) => {
    let last: LickNote | undefined
    for (let i = 0; i < text.length;) {
      const c = text[i]!
      if (c === '-') {
        i++
        continue
      }
      if (c in SLUR_OF) {
        if (!last) fail(li, i, `"${c}" links two notes; it needs a note before it.`)
        if (last.tech.some(isSlur)) fail(li, i, 'one h p / \\ between two notes.')
        last.tech.push(SLUR_OF[c]!)
        i++
        continue
      }
      if (!/\d/.test(c))
        fail(
          li,
          i,
          c === 'x'
            ? 'a muted note needs its fret first: 5x.'
            : /[br~]/.test(c)
              ? `"${c}" goes right after its fret: 7b9, 7b9r7, 7~.`
              : NOT_A_MARK(c),
        )
      const off = i % STEP
      if (off)
        fail(li, i, `a note starts on a step, every ${STEP} characters; this one is ${off} past a step.`)
      TOKEN.lastIndex = i
      const m = TOKEN.exec(text)!
      const fret = Number(m[1])
      if (fret > 24) fail(li, i, `fret ${fret} is past the 24th.`)
      const tech: NoteTech[] = []
      let bend: number | undefined
      for (const [mark, to, back] of m[2]!.matchAll(/b(\d+)|r(\d*)|[~x]/g)) {
        if (mark === '~') tech.push('vibrato')
        else if (mark === 'x') tech.push('mute')
        else if (to !== undefined) {
          if (bend !== undefined) fail(li, i, 'one bend per note.')
          bend = Number(to) - fret
          if (bend <= 0) fail(li, i, `a bend goes up: ${fret}b${fret + 2} bends a whole step.`)
          if (bend > 4) fail(li, i, 'bends go up 1 to 4 frets.')
          tech.push('bend')
        } else {
          if (bend === undefined || tech.includes('release'))
            fail(li, i, `a release follows a bend: ${fret}b${fret + 2}r${fret}.`)
          if (back && Number(back) !== fret)
            fail(li, i, `a release comes back to the fretted note: ${fret}b${fret + bend}r${fret}.`)
          tech.push('release')
        }
      }
      const midi = midiAt(TUNING, li + 1, fret)
      const note: LickNote = {
        string: li + 1,
        fret,
        midi,
        ...spellFrom(tonic, midi, scale),
        at: i / STEP,
        dur: 0,
        tech,
      }
      if (bend) note.bend = bend
      notes.push(note)
      typedAt.set(note, [li, i])
      last = note
      i += m[0].length
    }
  })

  if (!notes.length) throw new Error('No notes yet: write frets on the six lines.')
  notes.sort(byTime)
  for (const n of notes) n.dur = (notes.find((x) => x.at > n.at)?.at ?? length / STEP) - n.at
  for (const n of notes) {
    const slur = n.tech.find(isSlur)
    if (slur && !slurHolds(notes, n, slur))
      fail(
        ...typedAt.get(n)!,
        `${SLUR_NAME[slur]} needs a ${rises(slur) ? 'higher' : 'lower'} note after it on this string.`,
      )
  }
  return notes
}

/**
 * The notes on the tab grid: six named lines, a bar line every 4 beats; `parseTab` reads it back to the same notes.
 * Throws when a note's marks run into the next note on its string (the grid has no room to spell them).
 */
export function formatTab(notes: readonly LickNote[], perBeat = 4): string {
  const sorted = [...notes].sort(byTime)
  const end = Math.max(0, ...sorted.map((n) => n.at + Math.max(n.dur, Math.ceil(token(n).length / STEP))))
  const rows = NAMES.map(() => Array<string>(end * STEP).fill('-'))
  for (const n of sorted) {
    const prev = sorted.findLast((x) => x.string === n.string && x.at < n.at)
    if (prev && (n.at - prev.at) * STEP < room(prev))
      throw new Error(
        `Can't write this as tab: ${token(prev)} on the ${NAMES[n.string - 1]} string needs ` +
          `${Math.ceil(room(prev) / STEP)} steps before the next note there, and has ${n.at - prev.at}.`,
      )
    const text =
      token(n) +
      n.tech
        .filter(isSlur)
        .map((t) => MARKS[t](n))
        .join('')
    rows[n.string - 1]!.splice(n.at * STEP, text.length, ...text)
  }
  const bar = 4 * perBeat * STEP
  return rows
    .map((r, i) => {
      const line = r.join('')
      let out = `${NAMES[i]}|`
      for (let k = 0; k < line.length; k += bar) out += `${line.slice(k, k + bar)}|`
      return out
    })
    .join('\n')
}

// Re-fingering.

type Spot = { string: number; fret: number }

/** Every string and fret (0–22) that sounds a pitch. */
const spotsFor = (midi: number): Spot[] =>
  [1, 2, 3, 4, 5, 6].flatMap((string) => {
    const fret = midi - midiAt(TUNING, string, 0)
    return fret >= 0 && fret <= LAST_FRET ? [{ string, fret }] : []
  })

const product = <T>(lists: T[][]): T[][] =>
  lists.reduce<T[][]>((acc, l) => acc.flatMap((a) => l.map((x) => [...a, x])), [[]])

const less = (a: number[], b: number[]) => {
  const i = a.findIndex((x, k) => x !== b[k])
  return i >= 0 && a[i]! < b[i]!
}

/**
 * The notes re-fingered in the 5-fret window from `window`: each pitch on a string that keeps it inside, the highest
 * one, else the nearest spot outside (the idea of `placeInWindow` in caged.ts). A double stop keeps its string
 * spread, a slurred note its string, and bent, slid or shaken notes stay off open strings. Pitches, rhythm and marks
 * stay; marks that no longer lead anywhere go. Without `window`, the window that keeps the most notes inside, then
 * the most writable as tab, then the most marks, then sits nearest the notes' frets.
 */
export function placeNotes(notes: readonly LickNote[], window?: number): LickNote[] {
  if (window === undefined) {
    const near = Math.min(...notes.map((n) => n.fret))
    const marks = sum(notes.map((n) => n.tech.length))
    const score = (w: number, ns: LickNote[]) => [
      ns.filter((n) => n.fret < w || n.fret > w + 4).length,
      ns.filter((n) => cramped(ns, n)).length,
      marks - sum(ns.map((n) => n.tech.length)),
      Math.abs(w - near),
    ]
    let best: { cost: number[]; notes: LickNote[] } | undefined
    for (let w = 0; w + 4 <= LAST_FRET; w++) {
      const placed = placeNotes(notes, w)
      const cost = score(w, placed)
      if (!best || less(cost, best.cost)) best = { cost, notes: placed }
    }
    return best!.notes
  }
  const away = (f: number) => (f < window ? window - f : f > window + 4 ? f - window - 4 : 0)
  // shortcut: a pitch off the neck moves by octaves onto it; only an odd typed lick in a far window gets here.
  const sorted = notes
    .map((n) => {
      let midi = n.midi
      while (midi < midiAt(TUNING, 6, 0)) midi += 12
      while (midi > midiAt(TUNING, 1, LAST_FRET)) midi -= 12
      return midi === n.midi ? n : { ...n, midi }
    })
    .sort(byTime)
  const from = new Map<LickNote, LickNote>()
  for (const n of sorted) {
    const prev = sorted.findLast((x) => x.string === n.string && x.at < n.at)
    if (prev?.tech.some(isSlur)) from.set(n, prev)
  }
  const fretted = (n: LickNote) =>
    n.tech.some((t) => t === 'bend' || t === 'vibrato' || t.startsWith('slide')) ||
    !!from.get(n)?.tech.some((t) => t.startsWith('slide'))
  const options = (n: LickNote) => {
    const all = spotsFor(n.midi)
    const off = all.filter((s) => s.fret > 0)
    return fretted(n) && off.length ? off : all
  }

  const placed = new Map<LickNote, LickNote>()
  for (const at of new Set(sorted.map((n) => n.at))) {
    const col = sorted.filter((n) => n.at === at)
    const strings = col.map((n) => n.string)
    const spread = Math.max(...strings) - Math.min(...strings)
    let best: { cost: number[]; spots: Spot[] } | undefined
    for (const spots of product(col.map(options))) {
      const on = spots.map((s) => s.string)
      const crossed = spots.some((s, i) =>
        spots.some(
          (t, j) =>
            i !== j && (s.string === t.string || (col[i]!.midi - col[j]!.midi) * (s.string - t.string) > 0),
        ),
      )
      const before = [...placed.values()]
      const cost = [
        crossed ? 1 : 0,
        sum(spots.map((s) => away(s.fret))),
        col.filter((n, i) => cramped(before, { ...n, string: on[i]! })).length,
        col.filter((n, i) => from.has(n) && placed.get(from.get(n)!)!.string !== on[i]).length,
        Math.abs(Math.max(...on) - Math.min(...on) - spread),
        sum(on),
      ]
      if (!best || less(cost, best.cost)) best = { cost, spots }
    }
    col.forEach((n, i) => placed.set(n, { ...n, ...best!.spots[i]! }))
  }
  return tidySlurs([...placed.values()])
}

/**
 * A lick's notes moved to `tonic`: the same degrees, the home fingering shifted to the nearest octave that stays on
 * the neck. With `window` (a first fret), re-fingered inside the 5 frets from there, at the octave that fits best.
 */
export function lickNotes(lick: Lick, tonic = lick.tonic, window?: number): LickNote[] {
  const home = parseTab(lick.tab, lick.tonic, lick.scale)
  const k = mod(Note.chroma(tonic)! - Note.chroma(lick.tonic)!, 12)
  const fits = (d: number) => home.every((n) => n.fret + d >= 0 && n.fret + d <= LAST_FRET)
  const d = [k, k - 12].sort((a, b) => Math.abs(a) - Math.abs(b)).find(fits)
  const moved = home.map((n) => ({
    ...n,
    fret: n.fret + (d ?? k),
    midi: n.midi + (d ?? k),
    note: Note.transpose(tonic, degreeToInterval(n.degree)),
  }))
  if (window === undefined) return d === undefined ? placeNotes(moved) : moved
  const fit = (o: number) =>
    moved.filter((n) => spotsFor(n.midi + o).some((s) => s.fret >= window && s.fret <= window + 4)).length
  const o = [0, -12, 12, -24, 24].reduce((best, x) => (fit(x) > fit(best) ? x : best), 0)
  return placeNotes(
    moved.map((n) => ({ ...n, midi: n.midi + o })),
    window,
  )
}

export interface LickPosition {
  /** The window's first fret (the lowest fret for the home fingering). */
  window: number
  notes: LickNote[]
}

/**
 * Step 2's three positions, in neck order: the home fingering plus the two windows (frets 0–17) nearest it that
 * hold every note and share no spot with it (or, failing that, finger it differently). Windows that keep every
 * slide, slur and bend come first.
 */
export function lickPositions(lick: Lick, tonic = lick.tonic): LickPosition[] {
  const home = lickNotes(lick, tonic)
  const homeAt = Math.min(...home.map((n) => n.fret))
  const all: LickPosition[] = []
  for (let window = 0; window + 4 <= 17; window++) {
    const notes = lickNotes(lick, tonic, window)
    if (notes.every((n) => n.fret >= window && n.fret <= window + 4)) all.push({ window, notes })
  }
  const marks = (notes: LickNote[]) => notes.flatMap((n) => n.tech).join()
  const lost = (p: LickPosition) => (marks(p.notes) === marks(home) ? 0 : 1)
  all.sort(
    (a, b) =>
      lost(a) - lost(b) || Math.abs(a.window - homeAt) - Math.abs(b.window - homeAt) || a.window - b.window,
  )
  const spots = (p: LickPosition) => p.notes.map((n) => `${n.string}:${n.fret}`)
  const apart = (p: LickPosition, q: LickPosition) => !spots(p).some((s) => spots(q).includes(s))
  const differs = (p: LickPosition, q: LickPosition) => spots(p).join() !== spots(q).join()
  const picked: LickPosition[] = [{ window: homeAt, notes: home }]
  for (const ok of [apart, differs])
    for (const p of all)
      if (picked.length < 3 && p.window !== homeAt && picked.every((q) => ok(p, q))) picked.push(p)
  return picked.sort((a, b) => a.window - b.window)
}

/**
 * Whether a chart has the chord a lick fits: a chord on the same degree with all its tones. A 9th, 11th or 13th is
 * the lick's own color, so a plain 7th chord takes it.
 */
export function lickFits(lick: Pick<Lick, 'fits'>, bars: readonly NumberChord[][]) {
  const want = parseNashville(lick.fits)[0]!
  const tones = QUALITIES[want.quality].formula.filter((d) => !/9|11|13/.test(d))
  return bars
    .flat()
    .some((c) => c.degree === want.degree && tones.every((d) => QUALITIES[c.quality].formula.includes(d)))
}

// Three original sample licks; the catalog adds the rest.
export const SAMPLE_LICKS: readonly Lick[] = [
  {
    id: 'blues-bend-release',
    title: 'Bend, release, home',
    style: 'blues',
    tonic: 'A',
    scale: 'minor-pentatonic',
    perBeat: 3,
    tab: [
      'e|------------------------------------|',
      'B|8--5--------------------------------|',
      'G|------7b9r7-5-----------------------|',
      'D|------------------7~----------------|',
      'A|------------------------------------|',
      'E|------------------------------------|',
    ].join('\n'),
    techniques: ['bend', 'vibrato'],
    fits: '17',
    difficulty: 1,
    stage: 2,
  },
  {
    id: 'funk-sixteenths',
    title: 'Sixteenths and scratches',
    style: 'funk',
    tonic: 'E',
    scale: 'dorian',
    tab: [
      'e|------------------------------------------------|',
      'B|------------------------------------------------|',
      'G|------------------------7--7x-------------------|',
      'D|------5--7--------7h-9--------9--7--------------|',
      'A|7--7x----------7x-------------------7x-9--7-----|',
      'E|------------------------------------------------|',
    ].join('\n'),
    techniques: ['mute', 'legato'],
    fits: '1-7',
    difficulty: 2,
    stage: 5,
  },
  {
    id: 'neo-soul-slide',
    title: 'Slide up to the major 7th',
    style: 'neo-soul',
    tonic: 'D',
    scale: 'major',
    tab: [
      'e|------------------9-----------------------------|',
      'B|---------10h12----10----------------------------|',
      'G|9/----11----------------------11----------------|',
      'D|---------------------------------12~------------|',
      'A|------------------------------------------------|',
      'E|------------------------------------------------|',
    ].join('\n'),
    techniques: ['slide', 'legato', 'double-stop', 'vibrato'],
    fits: '1maj7',
    difficulty: 2,
    stage: 6,
  },
]
