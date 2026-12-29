// The text of a typed song chart, and moving a song to another key.
import { numberLabel } from './chords'
import { spellFrom } from './licks'
import { ascii, insteadOf, letterChord, numberChord, realize, renumber, simplerName } from './numbers'
import { barTicks, chordAt, type Song, type SongBar, type SongChord, type SongNote } from './song'
import type { Key } from './types'

/** A chart that doesn't read: `line` (from 1) is where. */
export class ChartError extends Error {
  line: number
  constructor(message: string, line: number) {
    super(message)
    this.line = line
  }
}

const fail = (message: string, line: number): never => {
  throw new ChartError(message, line)
}

/** A line's signs and bars. What none of them takes (spaces, commas, bar lines) only separates. */
const SIGNS = new RegExp(
  [
    /(?<name>\[[^\]]*\]?)/,
    /(?<open>\|+:)/,
    /(?<close>:\|+)(?:(?<again>:)|\s*(?:[x×]\s?(?<times>\d+)|(?<times2>\d+)\s?[x×]))?/,
    // 1:| is a 1 and the end of its repeat.
    /(?<ending>[1-9]\d*(?:,[1-9]\d*)*):(?!\|)/,
    // Am7(b5), D7(9) and E7(#9,b13) are one chord, not a split bar after it.
    /(?<bar>\([^()]*\)?|[<>]?(?!b\d)[A-G](?:(?!:\|)[^\s|,()[\]])*(?:\((?:maj|add|[b#♭♯])?\d+(?:,[b#♭♯]?\d+)*\))+>?|(?:(?!:\|)[^\s|,()[\]])+(?:\((?:maj|add|[b#♭♯])\d+\))?|[)\]])/,
  ]
    .map((r) => r.source)
    .join('|'),
  'gi',
)

interface Sign {
  kind: 'name' | 'open' | 'close' | 'ending' | 'bar'
  text: string
  line: number
  times?: number
}

const signsOf = (text: string): Sign[] =>
  text.split(/\r?\n/).flatMap((row, i) =>
    [...row.matchAll(SIGNS)].flatMap(({ groups: g = {} }): Sign[] => {
      const line = i + 1
      if (g.name) return [{ kind: 'name', text: g.name, line }]
      if (g.open) return [{ kind: 'open', text: g.open, line }]
      if (g.ending) return [{ kind: 'ending', text: g.ending, line }]
      if (g.bar) return [{ kind: 'bar', text: ascii(g.bar), line }]
      const times = g.times ?? g.times2
      const close: Sign = { kind: 'close', text: ':|', line, ...(times && { times: Number(times) }) }
      return g.again ? [close, { kind: 'open', text: '|:', line }] : [close]
    }),
  )

const isSilent = (token: string) => /^n\.?c\.?$/i.test(token)

/** Why a chord doesn't read, with what to write instead. */
function cantRead(token: string, key: Key): string {
  const say = (instead: string) => `Can't read "${token}": ${instead}`
  const capital = token[0]!.toUpperCase() + token.slice(1)
  if (/^[x×]\d+$|^\d+[x×]$/i.test(token)) return say('put it after the :| of its repeat, |: 1 4 :| x3')
  if (capital !== token && letterChord(capital, key.tonic)) return say(`write ${capital}`)
  const near = /^[A-G]/.test(token) && simplerName(token)
  if (near) return say(`write ${near}, the nearest chord the app has`)
  if (/^[a-z]{4,}:?$/i.test(token))
    return say(`a section's name goes in brackets, [${token.replace(':', '')}]`)
  if (token.endsWith(':')) return say('a repeat is |: 1 4 :| and its endings start with 1: and 2:')
  const root = /^[A-G][b#]?/.exec(token)?.[0]
  if (!root) return say(insteadOf(token) ?? 'write a number (1, 6-, 57) or a chord letter (G, Em, D7)')
  if (/^5(\/|$)/.test(token.slice(root.length)))
    return say(`write ${root} or ${root}m (there are no power chords yet)`)
  return say(`write a chord the app knows, like ${root}, ${root}m, ${root}7, ${root}maj7 or ${root}sus4`)
}

/** One chord with its push or diamond, without its place. */
function readChord(token: string, key: Key, line: number): Omit<SongChord, 'at'> {
  if (token === '%')
    fail('Can\'t read "%" in a split bar: it stands for a whole bar, so give it its own bar', line)
  if (isSilent(token)) fail(`Can't read "${token}" in a split bar: a silent bar is its own bar`, line)
  if (token === '>') fail('Can\'t read ">": write it right before its chord, like >4', line)
  if (token === '<') fail('Can\'t read "<": write it around one chord, like <4>', line)
  const diamond = /^<([^<>]+)>$/.exec(token)
  const push = /^>([^<>]+)$/.exec(token)
  const name = diamond?.[1] ?? push?.[1] ?? token
  if (/^><.+>$/.test(token)) fail(`Can't read "${token}": a chord is a push or a diamond, not both`, line)
  if (/^<[^<>]+$/.test(token)) fail(`Can't read "${token}": write ${token}> for a diamond`, line)
  if (/^[^<>]+>$/.test(token))
    fail(`Can't read "${token}": write >${name.slice(0, -1)} for a push or <${token} for a diamond`, line)
  const chord = numberChord(name) ?? letterChord(name, key.tonic) ?? fail(cantRead(name, key), line)
  return { ...chord, ...(push && { hit: 'push' }), ...(diamond && { hit: 'hold' }) }
}

const MOST = 8

/** Where a split bar's chords fall: shared evenly, each on a beat (an earlier one lasts longer), or on halves of one. */
function shares(n: number, time: SongBar['time']): number[] {
  const [beats, unit] = time
  let step = unit === 8 && beats > 3 && beats % 3 === 0 ? 3 : 1
  while (beats / step < n) step = step === 3 ? 1 : step / 2
  const tick = barTicks({ time }) / beats
  return Array.from({ length: n }, (_, i) => Math.ceil((i * beats) / step / n) * step * tick)
}

function readBar(
  text: string,
  before: SongBar | undefined,
  key: Key,
  time: SongBar['time'],
  line: number,
): SongBar {
  if (text === '%') {
    if (!before) return fail('Can\'t read "%": there is no bar before it to play again', line)
    return { time, chords: before.chords, ...(before.silent && { silent: true }) }
  }
  if (isSilent(text)) return { time, chords: [], silent: true }
  if (text === ')' || text === ']')
    fail(`"${text}" closes nothing: a split bar is (2- 5), a section [Verse]`, line)
  const split = text.startsWith('(')
  if (split && !text.endsWith(')')) fail(`"${text.trim()}" needs its closing )`, line)
  const tokens = split
    ? text
        .slice(1, -1)
        .split(/[\s|,]+/)
        .filter(Boolean)
    : [/^[<>]?[A-G]/.test(text) ? text : text.replace(/[()]/g, '')]
  if (!tokens.length) fail('Empty brackets: write the chords that share the bar, like (2- 5)', line)
  if (tokens.length > MOST)
    fail(`A bar holds at most ${MOST} chords: give some of these a bar of their own`, line)
  const at = shares(tokens.length, time)
  return { time, chords: tokens.map((t, i) => ({ ...readChord(t, key, line), at: at[i]! })) }
}

/** An ending as typed: its passes, and its bars (`to` not included). */
interface Ending {
  passes: number[]
  text: string
  line: number
  from: number
  to: number
}

/** Checks one repeat's endings and writes how many times it is played on each `:|`. */
function settle(bars: SongBar[], from: number, to: number, endings: Ending[], times: Map<number, number>) {
  const own = endings.filter((e) => e.from >= from && e.from < to)
  const closes = [...times.keys()].filter((i) => i >= from && i < to)
  const count = Math.max(2, ...closes.map((i) => times.get(i)!), ...own.flatMap((e) => e.passes))
  const seen = new Set<number>()
  own.forEach((e, i) => {
    if (i < own.length - 1 && !times.has(e.to - 1))
      fail(`Ending ${e.text} never goes back: add :| after its bars`, e.line)
    for (const pass of e.passes) {
      if (seen.has(pass)) fail(`Pass ${pass} is marked twice: each pass has one ending`, e.line)
      seen.add(pass)
    }
  })
  for (let pass = 1; own.length && pass <= count; pass++)
    if (!seen.has(pass))
      fail(`There is no ending for pass ${pass}: add ${pass}: and its bars`, own.at(-1)!.line)
  for (const i of closes) bars[i] = { ...bars[i]!, close: count }
}

/**
 * A typed chart's bars, its chords numbered from the key's own tonic. Throws a ChartError.
 * An ending runs to its `:|`; the last one stops at the end of its line, or a section or repeat before that.
 */
export function parseSongChart(text: string, key: Key, time: SongBar['time'] = [4, 4]): SongBar[] {
  const signs = signsOf(text)
  const bars: SongBar[] = []
  const endings: Ending[] = []
  /** The bars that go back, with the number typed after them (0 without one). */
  const times = new Map<number, number>()
  let name: Sign | undefined
  let open: Sign | undefined
  /** The sign that ends the ending under way, by its place in `signs`. */
  let until = 0
  let opens = false
  /** The first bar a `:|` would play again. */
  let since = 0

  const empty = (s: Sign) => fail(`${s.text} has no bars: write them after it`, s.line)
  signs.forEach((sign, i) => {
    const { kind, line } = sign
    if (kind === 'name') {
      if (name) empty(name)
      if (!sign.text.endsWith(']') || !sign.text.slice(1, -1).trim())
        fail(`Write a section's name in square brackets, like [Verse]`, line)
      name = sign
    } else if (kind === 'open') {
      if (open) fail('This |: never goes back: add :| where its repeat ends', open.line)
      open = sign
      opens = true
      since = bars.length
    } else if (kind === 'close') {
      if (since === bars.length) fail('This :| has nothing to repeat: write bars before it', line)
      if (sign.times !== undefined && sign.times < 2)
        fail(`Can't read "x${sign.times}": a repeat is played x2 or more`, line)
      times.set(bars.length - 1, sign.times ?? 0)
      since = bars.length
      open = undefined
    } else if (kind === 'ending') {
      const first = signs[i + 1]
      if (first?.kind !== 'bar')
        return fail(`Ending ${sign.text} has no bars: write them after ${sign.text}:`, line)
      const stop = signs.findIndex((s, j) => j > i && s.kind !== 'bar')
      const lineEnd = signs.findIndex((s, j) => j > i && s.line !== first.line)
      const closed =
        signs[stop]?.kind === 'close' &&
        (signs[stop].line === first.line || signs[stop + 1]?.kind === 'ending')
      const ends = [stop, closed ? -1 : lineEnd].filter((j) => j >= 0)
      until = Math.min(signs.length, ...ends)
      endings.push({
        passes: sign.text.split(',').map(Number),
        text: sign.text,
        line,
        from: bars.length,
        to: bars.length + until - i - 1,
      })
    } else {
      bars.push({
        ...readBar(sign.text, bars.at(-1), key, time, line),
        ...(name && { section: name.text.slice(1, -1).trim() }),
        ...(opens && { open: true }),
        ...(i < until && { endings: endings.at(-1)!.passes }),
      })
      name = undefined
      opens = false
    }
  })
  if (name) empty(name)
  if (open) fail('This |: never goes back: add :| where its repeat ends', (open as Sign).line)
  if (!bars.length) fail('The chart is empty: write a bar for each chord, like 1 4 5 1 or G C D G', 1)

  // A repeat's bars run to the next one: from its |:, or from the end of the repeat before it.
  let start = 0
  let back = false
  for (let i = 0; i <= bars.length; i++) {
    const bar = bars[i]
    if (!bar || (back && !bar.endings) || (bar.open && i !== start)) {
      settle(bars, start, i, endings, times)
      start = i
      back = false
    }
    if (times.has(i)) back = true
  }
  return bars
}

const chordText = (c: SongChord): string => {
  const roman = c.of && !c.bass ? realize([c], 'C')[0]!.roman : ''
  // Counted from a far key, a V/V may come out as a numeral no chart reads (bbVI/#v): then its number says it.
  const label = numberChord(roman) ? roman : numberLabel(c.degree, c.quality) + (c.bass ? `/${c.bass}` : '')
  return c.hit === 'push' ? `>${label}` : c.hit === 'hold' ? `<${label}>` : label
}

const barText = (bars: readonly SongBar[], i: number): string => {
  const { chords, silent } = bars[i]!
  if (silent) return 'N.C.'
  if (chords.length) return chords.length > 1 ? `(${chords.map(chordText).join(' ')})` : chordText(chords[0]!)
  const on = chordAt(bars, i)
  return on ? chordText({ ...on, hit: undefined }) : 'N.C.'
}

/**
 * The bars as chart text, which `parseSongChart` reads back: a line for each section, repeat and ending, else four bars
 * a line.
 */
export function formatSongChart(bars: readonly SongBar[]): string {
  const lines: string[][] = []
  let onLine = 0
  const line = (...signs: string[]) => {
    lines.push(signs)
    onLine = 0
  }
  bars.forEach((b, i) => {
    const before = bars[i - 1]
    const ends = b.endings?.join(',')
    const ending = ends && (before?.close || b.open || before?.endings?.join(',') !== ends)
    if (b.section) line(`[${b.section}]`)
    if (!i || b.section || b.open || ending || (!ends && (before?.endings || onLine === 4))) line()
    lines
      .at(-1)!
      .push(
        ...(b.open ? ['|:'] : []),
        ...(ending ? [`${ends}:`] : []),
        barText(bars, i),
        ...(b.close ? [':|'] : []),
        ...(b.close && b.close > 2 && !ends ? [`x${b.close}`] : []),
      )
    onLine++
  })
  return lines.map((l) => l.join(' ')).join('\n')
}

/**
 * The bars with their chords counted from another tonic. A minor chart shown from its relative major is typed and
 * read from there: `renumberBars(parseSongChart(text, C), 'C', 'A')`.
 */
export const renumberBars = (bars: readonly SongBar[], from: string, to: string): SongBar[] =>
  bars.map((b) => ({ ...b, chords: renumber([b.chords], from, to)[0]! }))

/** The song without the text he typed: its numbers or letters no longer say the same (`formatSongChart` writes it). */
const untyped = (song: Song): Song => {
  const out = { ...song }
  delete out.text
  return out
}

/** The same music counted from another key (after a wrong guess): every chord and note is renumbered and respelled. */
export function recount(song: Song, key: Key): Song {
  const scale = key.mode === 'major' ? 'major' : 'natural-minor'
  const respell = (n: SongNote): SongNote => ({ ...n, ...spellFrom(key.tonic, n.midi, scale) })
  return untyped({
    ...song,
    key,
    bars: renumberBars(song.bars, song.key.tonic, key.tonic),
    tracks: song.tracks.map((t) =>
      t.kind === 'drums'
        ? t
        : { ...t, bars: t.bars.map((bar) => bar.map((b) => ({ ...b, notes: b.notes.map(respell) }))) },
    ),
  })
}

/** A chart without tracks moved to another tonic, its numbers kept. Tab doesn't move without new fingerings. */
export const transpose = (song: Song, tonic: string): Song =>
  song.tracks.length || tonic === song.key.tonic ? song : untyped({ ...song, key: { ...song.key, tonic } })
