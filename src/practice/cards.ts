import { Note } from 'tonal'
import { ON_TIME_MS, median } from '../audio/timing'
import { QUALITIES } from '../theory/chords'
import { degreeToInterval } from '../theory/intervals'
import type { RealizedChord } from '../theory/numbers'
import {
  guideDegrees,
  isExtended,
  isInverted,
  isRepeat,
  isTransposed,
  minorHome,
  noteRole,
  type ChordRef,
} from '../theory/solo'
import type { Degree, Key } from '../theory/types'
import {
  barIndex,
  chordAt,
  landings,
  placeNotes,
  stepLength,
  type Landing,
  type PlacedNote,
  type Take,
} from './take'

export type CardId =
  | 'three'
  | 'string'
  | 'thirds'
  | 'guide'
  | 'rhythm'
  | 'space'
  | 'motif'
  | 'enclose'
  | 'bends'
  | 'dynamics'
  | 'mix'
  | 'aab'

export interface CardOptions {
  /** Three notes only: degrees of the key. They follow the chart (cardOptions) until the player picks them. */
  degrees: [Degree, Degree, Degree]
  picked?: boolean
  /** One string only. */
  string: number
  /** One note, rhythm only: a degree of the key. */
  degree: Degree
  /** Enclosures: each change's 3rd or root. */
  target: '3' | '1'
}

export const DEFAULT_OPTIONS: CardOptions = { degrees: ['1', 'b3', '4'], string: 2, degree: '1', target: '3' }

/** The options for a chart: the three notes not picked by hand are 1 b3 4 over a blues or minor chart, else 1 2 3. */
export function cardOptions(o: CardOptions, key: Key, chords: readonly ChordRef[]): CardOptions {
  if (o.picked) return o
  return { ...o, degrees: minorHome(key, chords[0]) ? ['1', 'b3', '4'] : ['1', '2', '3'] }
}

export interface Card {
  id: CardId
  title: string
  /** `chords`: the chart it is played over. */
  line: (o: CardOptions, chords?: readonly ChordRef[]) => string
  /** The card leaves the notes free, so the lick of the day can be worked into its solo. */
  lick: boolean
}

const FIFTHS: Degree[] = ['5', 'b5', '#5']

export const CARDS: Card[] = [
  {
    id: 'thirds',
    lick: false,
    title: 'Chord tones, 3rd on beat 1',
    line: () => 'Play only chord tones, and hit each chord’s 3rd on its beat 1.',
  },
  {
    id: 'guide',
    lick: false,
    title: 'Guide tones',
    line: (_, chords = []) => {
      const triads = chords.filter((c) => FIFTHS.includes(guideDegrees(c.quality)[1])).length
      const tones = !triads ? '7ths' : triads === chords.length ? '5ths' : '7ths (5ths on triads)'
      return `Follow the line of 3rds and ${tones}, moving as little as you can.`
    },
  },
  {
    id: 'three',
    lick: false,
    title: 'Three notes only',
    line: (o) => `Make music with just ${o.degrees.join(' ')}: rhythm and space do the rest.`,
  },
  {
    id: 'string',
    lick: false,
    title: 'One string only',
    line: (o) => `Stay on string ${o.string}: slide and shift along it.`,
  },
  {
    id: 'rhythm',
    lick: false,
    title: 'One note, rhythm only',
    line: (o) => `One note, ${o.degree}: say it all with rhythm.`,
  },
  { id: 'space', lick: true, title: 'Space', line: () => 'Play 2 bars, rest 2. Let the band breathe.' },
  {
    id: 'motif',
    lick: true,
    title: 'Motif',
    line: () =>
      'State a 3 to 5 note idea in bars 1–2, then repeat, transpose, displace, invert and extend it.',
  },
  {
    id: 'enclose',
    lick: true,
    title: 'Enclosures',
    line: (o) => `Land each change on its ${o.target === '3' ? '3rd' : 'root'}, from above and below.`,
  },
  {
    id: 'bends',
    lick: true,
    title: 'Bends to pitch',
    line: () => 'Bend up to a chord tone and hold it in tune.',
  },
  {
    id: 'dynamics',
    lick: true,
    title: 'Dynamics',
    line: () => '8 bars: start soft, build to your loudest at bar 7, ease at 8.',
  },
  {
    id: 'mix',
    lick: false,
    title: '3 over 1, ♭3 over 4', // the glyph itself: some places show a title without music()
    line: () =>
      'Over the 1 chord play the key’s 3, over the 4 chord the key’s b3. The 3 may pass by over the 4, not stay.',
  },
  {
    id: 'aab',
    lick: true,
    title: 'A A B over 12 bars',
    line: () => 'Say an idea in bars 1–2, say it again in 5–6, answer it in 9–10. Rest in between.',
  },
]

export interface CardResult {
  /** The mic heard the card's rule hold. Never a fail: otherwise the player grades the take. */
  pass: boolean
  /** No closing full stop: it is joined into a sentence (and is display text, so shown through `music()`). */
  detail: string
  /** The mic can't judge this card. */
  self?: boolean
  /** Too short to grade at all, by the mic or by hand (capstone 7 under its 16 bars). */
  short?: boolean
}

const mod = (a: number, n: number) => ((a % n) + n) % n
const pcOf = (key: Key, degree: Degree) => Note.chroma(Note.transpose(key.tonic, degreeToInterval(degree)))!

/** Choruses (passes through the chart) the take played from start to end. */
function fullChoruses(take: Take) {
  const L = take.chart.length
  const out = new Set<number>()
  const first = take.bars[0]?.index ?? 0
  const last = take.bars.at(-1)?.index ?? -1
  for (let c = Math.ceil(first / L); (c + 1) * L - 1 <= last; c++) out.add(c)
  return out
}

/** Every change of some full chorus passes `ok`, and the notes played in it pass `notes`. */
const anyChorus = (
  take: Take,
  l: Landing[],
  ok: (x: Landing) => boolean,
  notes: (inChorus: (p: PlacedNote) => boolean) => boolean = () => true,
) =>
  [...fullChoruses(take)].some(
    (c) =>
      l.filter((x) => x.change.chorus === c).every(ok) &&
      notes((p) => Math.floor(take.bars[p.bar]!.index / take.chart.length) === c),
  )

/** The share of notes that must keep a card's "only": three notes, chord tones. */
const MOSTLY = 0.9

/** Notes starting in take bars [i, i + count). */
function inBars(take: Take, placed: PlacedNote[], i: number, count: number) {
  const from = take.bars[i]!.time
  const last = take.bars[i + count - 1]!
  return placed.filter((p) => p.start >= from && p.start < last.time + last.length)
}

const MOTIF_STEPS = ['repeat', 'transpose', 'displace', 'invert', 'extend'] as const

/** The motif stated in bars 1–2, and which of the five steps were heard in the 2-bar spans after it. */
export function motifSteps(take: Take, placed: PlacedNote[]) {
  const motif = inBars(take, placed, 0, 2).slice(0, 5)
  const m = motif.map((p) => p.midi)
  const heard = MOTIF_STEPS.map((step, k) => {
    const s = k + 1
    if (motif.length < 3 || take.bars.length < 2 * s + 2) return false
    const seg = inBars(take, placed, 2 * s, 2)
    const head = seg.slice(0, m.length).map((p) => p.midi)
    if (step === 'repeat') return isRepeat(m, head)
    if (step === 'transpose') return isTransposed(m, head)
    if (step === 'invert') return isInverted(m, head)
    if (step === 'extend')
      return isExtended(
        m,
        seg.map((p) => p.midi),
      )
    const at = (p: PlacedNote, i: number) => p.start - take.bars[i]!.time
    const moved = Math.abs(at(seg[0]!, 2 * s) - at(motif[0]!, 0)) >= 0.75 * stepLength(take, 0)
    return isRepeat(m, head) && moved
  })
  return { motif, heard: MOTIF_STEPS.filter((_, k) => heard[k]) }
}

export interface Bend {
  t: number
  to: number
}

/**
 * Bends to pitch: after a pick, the pitch rises at least 80¢ without a new pick and holds within ±20¢ of a
 * chord tone for 120 ms. One bend per pick.
 */
export function findBends(take: Take): Bend[] {
  const out: Bend[] = []
  let base: number | null = null
  let hold: { from: number; to: number } | null = null
  let done = false
  for (const f of take.frames) {
    if (f.onset) [base, hold, done] = [null, null, false]
    if (f.pitch === null) {
      hold = null
      continue
    }
    if (base === null) {
      base = f.pitch
      continue
    }
    if (done) continue
    const m = Math.round(f.pitch)
    const chord = chordAt(take, barIndex(take, f.t), f.t)
    const on =
      f.pitch - base >= 0.8 && Math.abs(f.pitch - m) <= 0.2 && noteRole(m, chord, take.key).role === 'chord'
    if (!on) hold = null
    else if (!hold || hold.to !== m) hold = { from: f.t, to: m }
    else if (f.t - hold.from >= 0.12) {
      out.push({ t: hold.from, to: m })
      done = true
    }
  }
  return out
}

/**
 * For the bend meter: the chord tone above the picked note nearest the pitch now (both fractional MIDI), and how far
 * off it is.
 */
export function bendTarget(pitch: number, picked: number, chord: ChordRef, key: Key) {
  const above = Array.from({ length: 12 }, (_, i) => Math.round(picked) + 1 + i)
  const midi = above
    .filter((m) => noteRole(m, chord, key).role === 'chord')
    .reduce((best, m) => (Math.abs(m - pitch) < Math.abs(best - pitch) ? m : best))
  return { midi, note: noteRole(midi, chord, key).note, cents: Math.round((pitch - midi) * 100) }
}

/** Each bar's level while playing, in dB (-Infinity for a silent bar). */
export function barLevels(take: Take): number[] {
  return take.bars.map((bar) => {
    const f = take.frames.filter((x) => x.pitch !== null && x.t >= bar.time && x.t < bar.time + bar.length)
    return f.length ? 20 * Math.log10(f.reduce((s, x) => s + x.rms, 0) / f.length) : -Infinity
  })
}

/** The key's dominant chord on a degree: the 1 and the 4 of a blues. */
const isDominant = (c: ChordRef, key: Key, degree: Degree) =>
  c.root === Note.transpose(key.tonic, degreeToInterval(degree)) &&
  ['3', 'b7'].every((d) => QUALITIES[c.quality].formula.includes(d))

/**
 * What a card needs of its chart and doesn't find there, after "This card needs"; null when it can be played: the
 * changes for a card about landing them, a dominant 1 and 4 for the one that mixes the 3rds.
 */
export function needs(id: CardId, key: Key, chords: readonly RealizedChord[]): string | null {
  if (!chords.length) return null
  if (id === 'mix')
    return ['1', '4'].every((d) => chords.some((c) => isDominant(c, key, d)))
      ? null
      : 'a blues, with dominant 7ths on 1 and 4'
  return ['thirds', 'guide', 'enclose'].includes(id) && chords.every((c) => c.symbol === chords[0]!.symbol)
    ? 'a chart with changes'
    : null
}

/** What the mic heard of a card's rule. It never passes a take with no notes, nor one over a chart the card can't use. */
export function check(id: CardId, o: CardOptions, take: Take): CardResult {
  const missing = needs(id, take.key, take.chart.flat())
  if (missing) return { pass: false, detail: `This card needs ${missing}` }
  const placed = placeNotes(take)
  const result = judge(id, o, take, placed)
  return placed.length ? result : { ...result, pass: false }
}

/** Beats a note may last over a chord it only passes by. */
const HELD = 0.9

/** The bar (counted from 1) where the key's 3 was held over the 4 chord, if it was. */
function heldOverFour(take: Take, placed: PlacedNote[]): number | null {
  const three = pcOf(take.key, '3')
  const beat = take.bars[0] ? take.bars[0].length / take.feel.beats : 0
  // Picked again and again it is held too: one note, until another comes or half a beat of rest.
  const thirds = placed
    .reduce<{ midi: number; start: number; end: number }[]>((out, p) => {
      const last = out.at(-1)
      if (last?.midi === p.midi && p.start - last.end < beat / 2) last.end = Math.max(last.end, p.end)
      else out.push({ midi: p.midi, start: p.start, end: p.end })
      return out
    }, [])
    .filter((p) => mod(p.midi, 12) === three)
  const i = take.bars.findIndex((bar) => {
    const chords = take.chart[bar.index % take.chart.length]!
    const length = bar.length / chords.length
    return chords.some((c, k) => {
      const from = bar.time + k * length
      const over = (p: { start: number; end: number }) =>
        Math.min(p.end, from + length) - Math.max(p.start, from)
      return (
        isDominant(c, take.key, '4') && thirds.some((p) => over(p) >= HELD * (bar.length / take.feel.beats))
      )
    })
  })
  return i < 0 ? null : i + 1
}

const contour = (m: number[]) =>
  m
    .slice(1)
    .map((x, i) => Math.sign(x - m[i]!))
    .join()

/** The fewest notes to change, add or leave out to turn one phrase into the other, from any starting pitch. */
function edits(a: number[], b: number[]) {
  const from = (shift: number) => {
    let row = [0, ...b.map((_, j) => j + 1)]
    for (const [i, x] of a.entries()) {
      const next = [i + 1]
      for (const [j, y] of b.entries())
        next.push(Math.min(next[j]! + 1, row[j + 1]! + 1, row[j]! + (x + shift === y ? 0 : 1)))
      row = next
    }
    return row.at(-1)!
  }
  return Math.min(...a.flatMap((x) => b.map((y) => from(y - x))))
}

/** From this many notes on, the same ups and downs are the same idea; under it, unrelated phrases share them too. */
const CONTOUR = 6
/** Said again: the same shape, from the same note or moved, or with a note or two changed for the new chord. */
const sameIdea = (a: number[], b: number[]) =>
  Math.min(a.length, b.length) >= 3 &&
  ((a.length === b.length && a.length >= CONTOUR && contour(a) === contour(b)) ||
    edits(a, b) <= Math.min(2, Math.floor(Math.max(a.length, b.length) / 3)))

/**
 * A A B over take bars [i, i + 12): two bars said and two rested, three times over. A phrase may end on beat 1 of its
 * rest, and may start in the last beat of the rest before it.
 */
function aabForm(take: Take, placed: PlacedNote[], i: number) {
  const step = stepLength(take, i)
  const pickup = take.bars[i]!.length / take.feel.beats + step / 2
  const from = (b: number) => take.bars[i + b]?.time ?? take.bars.at(-1)!.time + take.bars.at(-1)!.length
  const within = (a: number, b: number) =>
    placed.filter((p) => p.start >= a && p.start < b).map((p) => p.midi)
  const [idea, again, answer] = [0, 4, 8].map((b) => within(from(b) - pickup, from(b + 2) + step))
  const clear = [2, 6, 10].filter((b) => !within(from(b) + step, from(b + 2) - pickup).length).length
  return {
    idea: idea!,
    answer: answer!,
    clear,
    same: sameIdea(idea!, again!),
    // An answer may lean on the idea: only the very same shape is the idea a third time.
    third: !!answer!.length && edits(idea!, answer!) === 0,
  }
}

function judge(id: CardId, o: CardOptions, take: Take, placed: PlacedNote[]): CardResult {
  const l = landings(take, placed)
  switch (id) {
    case 'three': {
      const set = o.degrees.map((d) => pcOf(take.key, d))
      const inSet = placed.filter((p) => set.includes(mod(p.midi, 12))).length
      return {
        pass: placed.length >= 8 && inSet >= MOSTLY * placed.length,
        detail: `${inSet} of ${placed.length} notes were ${o.degrees.join(' ')}`,
      }
    }
    case 'string':
      return { pass: false, self: true, detail: 'Grade this one yourself: the mic hears pitch, not strings' }
    case 'thirds':
    case 'guide': {
      const ok = (x: Landing) => {
        const g = guideDegrees(x.change.chord.quality)
        return x.landed && (id === 'thirds' ? [g[0]] : g).includes(x.role!.degree)
      }
      const changes = `${l.filter(ok).length} of ${l.length} changes`
      if (id === 'guide') return { pass: anyChorus(take, l, ok), detail: `${changes} on a guide tone` }
      // A note picked a step ahead of a change counts on the chord it lands on.
      const tones = placed.filter((p) => p.role === 'chord' || l.some((x) => x.landed && x.note === p))
      return {
        pass: anyChorus(
          take,
          l,
          ok,
          (mine) => tones.filter(mine).length >= MOSTLY * placed.filter(mine).length,
        ),
        detail: `${changes} on the 3rd, ${tones.length} of ${placed.length} notes chord tones`,
      }
    }
    case 'rhythm': {
      const pc = pcOf(take.key, o.degree)
      const off = placed.filter((p) => mod(p.midi, 12) !== pc).length
      const ms = placed.length ? median(placed.map((p) => p.offsetMs)) : 0
      const inTime = !take.timed || Math.abs(ms) <= ON_TIME_MS
      return {
        pass: placed.length >= 8 && off === 0 && inTime,
        detail: `${placed.length - off} notes on ${o.degree}${off ? `, ${off} others` : ''}${take.timed && placed.length ? `, median ${Math.round(Math.abs(ms))} ms ${ms < 0 ? 'early' : 'late'}` : ''}`,
      }
    }
    case 'space': {
      const cycles = Math.floor(take.bars.length / 4)
      let clear = 0
      let played = 0
      for (let c = 0; c < cycles; c++) {
        if (inBars(take, placed, 4 * c, 2).length) played++
        const rest = take.bars[4 * c + 2]!
        const step = stepLength(take, 4 * c)
        const end = rest.time + 2 * rest.length
        if (!placed.some((p) => p.start >= rest.time + step && p.start < end - step)) clear++
      }
      return {
        pass: cycles >= 2 && clear === cycles && played === cycles,
        detail: `Rests kept clear: ${clear} of ${cycles}`,
      }
    }
    case 'motif': {
      const { motif, heard } = motifSteps(take, placed)
      if (motif.length < 3) return { pass: false, detail: 'State a 3 to 5 note idea in bars 1–2' }
      return {
        pass: heard.length >= 4,
        detail: `Heard ${heard.join(', ') || 'none yet'} (${heard.length} of 5)`,
      }
    }
    case 'enclose': {
      const enclosed = (x: Landing) => {
        if (!x.note || x.role!.degree !== (o.target === '1' ? '1' : guideDegrees(x.change.chord.quality)[0]))
          return false
        const before = placed.filter((p) => p.start < x.note!.start).slice(-2)
        const d = before.map((p) => p.midi - x.note!.midi).sort((a, b) => a - b)
        return d.length === 2 && d[0]! >= -2 && d[0]! <= -1 && d[1]! >= 1 && d[1]! <= 2
      }
      const later = l.slice(1)
      const good = later.filter(enclosed).length
      const pass = [...fullChoruses(take)].some((c) => {
        const mine = later.filter((x) => x.change.chorus === c)
        return mine.length > 0 && 2 * mine.filter(enclosed).length >= mine.length
      })
      return { pass, detail: `${good} of ${later.length} changes enclosed` }
    }
    case 'bends': {
      const bends = findBends(take).length
      return { pass: bends >= 3, detail: `${bends} bend${bends === 1 ? '' : 's'} to a chord tone` }
    }
    case 'dynamics': {
      const db = barLevels(take)
      if (db.length < 8) return { pass: false, detail: 'Play all 8 bars' }
      const soft = Math.min(db[0]!, db[1]!)
      const late = db.slice(4, 8)
      const loud = Math.max(...late)
      const peak = 5 + late.indexOf(loud)
      const rise = Math.round(loud - soft)
      return {
        pass: Number.isFinite(rise) && rise >= 10 && db[7]! < Math.max(...db.slice(4, 7)),
        detail: Number.isFinite(rise)
          ? `Up ${rise} dB from the softest of bars 1–2 to the peak at bar ${peak}`
          : 'Play every bar, softly at first',
      }
    }
    case 'mix': {
      const over = (note: Degree, chord: Degree) =>
        placed.some((p) => mod(p.midi, 12) === pcOf(take.key, note) && isDominant(p.chord, take.key, chord))
      const landed = l.filter((x) => x.landed).length
      const three = over('3', '1')
      const flat = over('b3', '4')
      const held = heldOverFour(take, placed)
      return {
        pass: fullChoruses(take).size > 0 && landed >= 0.8 * l.length && three && flat && held === null,
        detail:
          `${landed} of ${l.length} changes landed, ${three ? '3 heard' : 'no 3'} over the 1, ` +
          `${flat ? 'b3 heard' : 'no b3'} over the 4` +
          (held === null ? '' : `, but the 3 held over the 4 in bar ${held}`),
      }
    }
    case 'aab': {
      const forms = Array.from({ length: Math.floor(take.bars.length / 12) }, (_, c) =>
        aabForm(take, placed, 12 * c),
      )
      const good = forms.find((f) => f.same && f.answer.length > 0 && !f.third && f.clear === 3)
      const f = good ?? forms.at(-1)
      if (!f) return { pass: false, detail: 'Play all 12 bars' }
      if (f.idea.length < 3) return { pass: false, detail: 'Say an idea of 3 notes or more in bars 1–2' }
      const answer = !f.answer.length ? 'no answer' : f.third ? 'the idea again' : 'a new answer'
      return {
        pass: !!good,
        detail: `${f.same ? 'The idea came back in bars 5–6' : 'Bars 5–6 were not the idea of 1–2'}, ${answer} in 9–10, ${f.clear} of 3 rests kept`,
      }
    }
  }
}
