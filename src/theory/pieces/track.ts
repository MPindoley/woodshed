// How a piece is written: tab (the lick grid of licks.ts) and strum signs over a chart, turned into a song's bars.
import { TUNINGS } from '../fretboard'
import { isSlur, parseTab, type LickNote } from '../licks'
import { parseBars } from '../numbers'
import { barTicks, type Song, type SongBar, type SongBeat, type SongNote, type SongTrack } from '../song'

/**
 * A span of steps cut into writable values: whole beats from a beat (a half from beats 1 and 3), else to the beat.
 * `dots`: also a dotted quarter from beats 1 and 3, and a dotted half from beat 1.
 */
export function split(start: number, len: number, perBeat: number, dots = false): [number, number][] {
  const bar = 4 * perBeat
  const out: [number, number][] = []
  while (len > 0) {
    const pos = start % bar
    const fits = [
      ...(pos === 0 ? [bar] : []),
      ...(dots && pos === 0 ? [3 * perBeat] : []),
      ...(pos % (2 * perBeat) === 0 ? [2 * perBeat] : []),
      ...(dots && pos % (2 * perBeat) === 0 && perBeat % 2 === 0 ? [1.5 * perBeat] : []),
      ...(pos % perBeat === 0 ? [perBeat] : []),
    ]
    const l = fits.find((x) => x <= len) ?? Math.min(len, perBeat - (pos % perBeat))
    out.push([start, l])
    start += l
    len -= l
  }
  return out
}

type Value = Pick<SongBeat, 'value' | 'dots' | 'tuplet'>
/** Ticks → how it is written. */
const VALUES: Record<number, Value> = {
  240: { value: 16, dots: 0 },
  320: { value: 8, dots: 0, tuplet: [3, 2] },
  480: { value: 8, dots: 0 },
  640: { value: 4, dots: 0, tuplet: [3, 2] },
  720: { value: 8, dots: 1 },
  960: { value: 4, dots: 0 },
  1440: { value: 4, dots: 1 },
  1920: { value: 2, dots: 0 },
  2880: { value: 2, dots: 1 },
  3840: { value: 1, dots: 0 },
  5760: { value: 1, dots: 1 },
}

interface Grid {
  key: Song['key']
  time?: SongBar['time']
  /** Ticks in a step of the tab: 480 for 8ths, 320 for a shuffle's triplets in 4/4. */
  step: number
}

/** The names of a tab's lines, high E first; the last one, without a name, holds the signs. */
const LINES = 'eBGDAE '

/** A stretch of a track: its tab, only the lines with something on them. A track without tab rests. */
interface Part {
  bars: number
  tab?: readonly string[]
}

/**
 * A guitar track from its tab, stretch by stretch. The line without a name holds the signs, on the same
 * steps: `D` and `U` are strokes, `r` a rest from there to the next note (without one a note lasts until the next).
 */
export function trackFromTab(name: string, parts: readonly Part[], grid: Grid): SongTrack {
  const { key, time = [4, 4], step } = grid
  const bar = barTicks({ time }) / step
  const scale = key.mode === 'major' ? 'major' : 'natural-minor'
  const bars = parts.flatMap(({ bars, tab }, i): SongBeat[][] => {
    const out = Array.from({ length: bars }, (): SongBeat[] => [])
    const write = (start: number, end: number, notes: LickNote[], stroke?: SongBeat['stroke']) =>
      split(start, end - start, bar / 4, time[1] === 4).forEach(([at, len], k, all) =>
        out[Math.floor(at / bar)]!.push({
          at: (at % bar) * step,
          dur: len * step,
          ...VALUES[len * step]!,
          voice: 0,
          notes: notes.map((n) => songNote(n, k > 0, k === all.length - 1)),
          ...(stroke && !k && { stroke }),
        }),
      )
    const end = bars * bar
    if (!tab) {
      write(0, end, [])
      return out
    }
    const lines = new Map(tab.map((l) => [l[0]!, l.slice(1).replaceAll('|', '')]))
    if (lines.size < tab.length || [...lines.keys()].some((n) => !LINES.includes(n)))
      throw new Error(`${name}, stretch ${i + 1}: name each line once, with one of "${LINES}"`)
    if ([...lines.values()].some((l) => l.length !== 3 * end))
      throw new Error(`${name}, stretch ${i + 1}: ${bars} bars take ${end} steps on every line`)
    const line = (n: string) => lines.get(n) ?? '-'.repeat(3 * end)
    const signs = line(' ')
    const notes = parseTab([...LINES].slice(0, 6).map(line).join('\n'), key.tonic, scale)
    let at = 0
    while (at < end) {
      const next = notes.find((n) => n.at > at)?.at ?? end
      const here = notes.filter((n) => n.at === at)
      const rest = here.length ? signs.indexOf('r', at * 3 + 1) / 3 : at
      const stop = rest >= at && rest < next ? rest : next
      const sign = signs[at * 3]
      write(at, stop, here, sign === 'D' ? 'down' : sign === 'U' ? 'up' : undefined)
      write(stop, next, [])
      at = next
    }
    return out
  })
  return { name, kind: 'strings', tuning: TUNINGS.standard, capo: 0, bars }
}

/** A tied note is struck once: its marks go on the first part, and a slur or a slide leaves from the last. */
function songNote(
  { string, fret, midi, note, degree, tech, bend }: LickNote,
  tied: boolean,
  last: boolean,
): SongNote {
  return {
    string,
    fret,
    midi,
    note,
    degree,
    tech: tech.filter((t) => (isSlur(t) ? last : !tied)),
    ...(bend && !tied && { bend }),
    ...(tied && { tied }),
  }
}

/**
 * Strums as tab: [shape, signs] in turn, one sign a step (`D`, `U`, `r`, and `.` goes on). The shape is a chart from
 * the low string; a downstroke takes all of it, an upstroke its top three strings.
 */
export function strummed(...strums: readonly (readonly [shape: string, signs: string])[]): string[] {
  const lines = Array<string>(7).fill('')
  for (const [shape, signs] of strums) {
    const frets = [...shape].reverse()
    const top = frets.flatMap((f, i) => (f === 'x' ? [] : [i])).slice(0, 3)
    for (const sign of signs.replaceAll(' ', '')) {
      frets.forEach((f, i) => {
        const struck = f !== 'x' && (sign === 'D' || (sign === 'U' && top.includes(i)))
        lines[i] += (struck ? f : '-').padEnd(3, '-')
      })
      lines[6] += (sign === '.' ? '-' : sign).padEnd(3, '-')
    }
  }
  return lines.map((l, i) => `${LINES[i]}|${l}|`)
}

interface Stretch {
  section?: string
  /** Its chords as a chart: one a bar, `(2- 5)` two in one. */
  chart: string
  /** Repeat signs and endings, by the bar's place in the stretch. */
  marks?: Record<number, Partial<SongBar>>
  /** Each track's tab over these bars; a track without one rests. */
  tabs: readonly (readonly string[] | undefined)[]
}

type Written = Required<Pick<Song, 'level' | 'about'>> &
  Pick<Song, 'id' | 'title' | 'key' | 'bpm' | 'style'> &
  Grid & {
    /** The tracks' names. */
    tracks: readonly string[]
    stretches: readonly Stretch[]
  }

/** A piece as a song. Its last chord is a diamond: the band strikes it once, so the tune lands and doesn't just stop. */
export function piece({ tracks, stretches, step, time = [4, 4], ...song }: Written): Song {
  const charts = stretches.map((s) => parseBars(s.chart))
  const end = charts.at(-1)!.at(-1)!
  return {
    ...song,
    source: 'piece',
    time: 0,
    bars: stretches.flatMap(({ section, marks }, s) =>
      charts[s]!.map((chords, i) => ({
        time,
        ...(section && !i && { section }),
        ...marks?.[i],
        chords: chords.map((c, k) => ({
          ...c,
          at: (k * barTicks({ time })) / chords.length,
          ...(chords === end && { hit: 'hold' as const }),
        })),
      })),
    ),
    tracks: tracks.map((name, t) =>
      trackFromTab(
        name,
        stretches.map(({ tabs }, s) => ({ bars: charts[s]!.length, tab: tabs[t] })),
        { key: song.key, time, step },
      ),
    ),
  }
}
