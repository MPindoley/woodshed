// Chords for a melody, as numbers: for each bar the chord that holds its long and strong notes, chosen so that the
// whole row of chords moves well and comes home.
import { Note } from 'tonal'
import { QUALITIES, type QualityId } from './chords'
import { degreeToInterval } from './intervals'
import { parseBars, type NumberChord } from './numbers'
import type { GridTone } from './pulse'
import { SCALES } from './scales'
import type { Key } from './types'

export interface Suggestion {
  name: string
  /** What it does, in a few words. */
  about: string
  /** One chord a bar, numbered from the key's own tonic. */
  chords: NumberChord[]
}

/** The chords each suggestion may use, as numbers from the key's own tonic. */
const PALETTES: Record<Key['mode'], { name: string; about: string; chart: string }[]> = {
  major: [
    { name: 'Plain', about: 'the key’s 1, 4, 5 and 6-', chart: '1 4 5 6-' },
    { name: 'Full', about: 'all the key’s chords, with 7ths', chart: '1maj7 2-7 3-7 4maj7 57 6-7' },
    {
      name: 'Color',
      about: 'with borrowed chords and the 5 of another chord',
      chart: '1 2-7 37 4 4- 57 6-7 17 27 b6 b7',
    },
  ],
  minor: [
    { name: 'Plain', about: 'the key’s 1-, 4-, b6 and b7', chart: '1- 4- b6 b7' },
    { name: 'Full', about: 'all the key’s chords, with 7ths', chart: '1-7 b3maj7 4-7 5-7 b6maj7 b7' },
    {
      name: 'Color',
      about: 'with the major 5, the major 4 and the 2ø',
      chart: '1- 2ø b3 4-7 4 57 b6maj7 b7',
    },
  ],
}

const mod = (n: number) => ((n % 12) + 12) % 12
const semis = (degree: string) => mod(Note.chroma(Note.transpose('C', degreeToInterval(degree)))!)
/** Semitones from the key's tonic. */
const pcs = (root: number, quality: QualityId) => QUALITIES[quality].formula.map((d) => mod(root + semis(d)))
const has = (c: NumberChord, degree: string) => QUALITIES[c.quality].formula.includes(degree)

/** How well a chord holds a bar's notes, about -1 to 1: the long notes and the ones on strong beats count most. */
function holds(
  c: NumberChord,
  bar: readonly GridTone[],
  tonic: number,
  scale: readonly number[],
  steps: number,
) {
  const root = semis(c.degree)
  const tones = pcs(root, c.quality)
  let sum = 0
  let weight = 0
  for (const n of bar) {
    const w = n.dur * (n.at % steps === 0 ? 2 : n.at % (steps / 2) === 0 ? 1.5 : n.at % 4 === 0 ? 1.2 : 0.8)
    const pc = mod(n.midi - tonic)
    const place = tones.indexOf(pc)
    weight += w
    // The 3rd says most about a chord, the 7th least about whether the melody belongs to it.
    if (place >= 0) sum += w * [0.9, 1, 0.9, 0.6][Math.min(place, 3)]!
    // A half step over a chord tone rubs against it; other notes of the key pass.
    else if (tones.includes(mod(pc - 1))) sum -= w * 0.9
    else sum -= w * (scale.includes(pc) ? 0.2 : 0.8)
  }
  return weight ? sum / weight : 0
}

/** How well one chord leads to the next. */
function moves(from: NumberChord, to: NumberChord) {
  if (from.degree === to.degree && from.quality === to.quality) return -0.15
  const down = mod(semis(from.degree) - semis(to.degree))
  const dom7 = has(from, 'b7') && has(from, '3')
  // The 5 of another chord has to go there.
  if (dom7 && !['5', 'b7'].includes(from.degree)) return down === 7 ? 0.45 : -1
  if (from.degree === '4' && has(from, 'b3')) return to.degree === '1' ? 0.35 : -0.3
  if (from.degree === '5') return to.degree === '1' ? 0.4 : ['6', 'b6'].includes(to.degree) ? 0.2 : -0.2
  if (to.degree === '5' && ['2', '4', 'b6'].includes(from.degree)) return 0.3
  if (from.degree === 'b7') return ['1', '4', 'b3'].includes(to.degree) ? 0.2 : -0.1
  return down === 7 ? 0.25 : 0
}

const HOME = 0.5

/**
 * Up to three rows of chords for a melody on a 16th grid (`steps` a bar; a pickup is left out), one chord a bar:
 * plain, fuller and more colorful. Rows that come out the same are given once. `count` bars, or as many as the notes
 * fill.
 */
export function suggestChords(
  tones: readonly GridTone[],
  key: Key,
  { steps = 16, count = Math.ceil(Math.max(0, ...tones.map((n) => n.at + 1)) / steps) } = {},
): Suggestion[] {
  if (!count) return []
  const tonic = Note.chroma(key.tonic)!
  const scale = SCALES[key.mode === 'major' ? 'major' : 'natural-minor'].formula.map(semis)
  // Each bar's notes, a held one in every bar it sounds in, timed from the bar's start.
  const bars = Array.from({ length: count }, (_, b) =>
    tones.flatMap((n) => {
      const from = Math.max(n.at, b * steps)
      const to = Math.min(n.at + n.dur, (b + 1) * steps)
      return n.at + n.dur > 0 && to > from ? [{ midi: n.midi, at: from - b * steps, dur: to - from }] : []
    }),
  )
  const end = tones.length ? mod(tones.at(-1)!.midi - tonic) : 0
  const home = semis(key.mode === 'major' ? '3' : 'b3')
  // A tune that stops on 1, 3 or 5 is home; any other note asks to go round again, from the 5.
  const last = [0, home, 7].includes(end) ? '1' : '5'

  const rows = PALETTES[key.mode].map(({ name, about, chart }) => {
    const chords = parseBars(chart).flat()
    const fit = bars.map((bar) => chords.map((c) => 2 * holds(c, bar, tonic, scale, steps)))
    // The best way to reach each chord in each bar (Viterbi).
    let score = chords.map(
      (c, i) =>
        fit[0]![i]! +
        (c.degree === '1' ? HOME : 0) -
        (c.degree === '1' && has(c, 'b7') && has(c, '3') ? HOME : 0),
    )
    const back: number[][] = []
    for (let b = 1; b < count; b++) {
      const from: number[] = []
      score = chords.map((c, i) => {
        const ways = chords.map((p, j) => score[j]! + moves(p, c))
        const best = ways.indexOf(Math.max(...ways))
        from.push(best)
        return ways[best]! + fit[b]![i]!
      })
      back.push(from)
    }
    const dom7 = (c: NumberChord) => has(c, 'b7') && has(c, '3') && c.degree !== '5'
    const total = score.map(
      (s, i) => s + (chords[i]!.degree === last ? HOME : 0) - (dom7(chords[i]!) ? 1 : 0),
    )
    let at = total.indexOf(Math.max(...total))
    const path = [at]
    for (const from of back.toReversed()) path.unshift((at = from[at]!))
    return { name, about, chords: path.map((i) => chords[i]!) }
  })
  const seen = new Set<string>()
  return rows.filter(({ chords }) => {
    const text = chords.map((c) => c.degree + c.quality).join(' ')
    return !seen.has(text) && seen.add(text)
  })
}
