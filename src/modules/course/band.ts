// The pure parts of the units played over a band or in chords (1.2, 2.2 and 2.6): what to play, and what a run shows.
import type { CardResult } from '../../practice/cards'
import type { Take } from '../../practice/take'
import { neck, type NeckOptions } from '../../theory/fretboard'
import { parseBars, realize } from '../../theory/numbers'
import { PROGRESSIONS } from '../../theory/progressions'
import { chordsInScale } from '../../theory/scales'
import { STRING_SETS, triads, type Inversion, type StringSet, type TriadQuality } from '../../theory/triads'
import type { FretNote } from '../../theory/types'
import { voicings } from '../../theory/voicings'
import { BY_EAR } from '../capstone/capstones'
import { INVERSION_NAMES } from '../../ui/options'
import type { Step } from '../triads/StepDrill'

const SETS = Object.keys(STRING_SETS) as StringSet[]
const mod = (a: number, n: number) => ((a % n) + n) % n

/** 1.2's drill: the climb Today runs that day (todayRoutine's `set` and `inversion`). */
export const climbShape = (day: number) => ({
  set: SETS[mod(day, SETS.length)]!,
  inversion: mod(day, 3) as Inversion,
})

/** Frets the hand may travel from one drawn triad to the next. */
const REACH = 7
const low = (notes: FretNote[]) => Math.min(...notes.map((n) => n.fret))

/**
 * 1.2's check: the key's seven triads in order, each on a string set and in an inversion picked by its roll (0 to 1),
 * at the shape's lowest place on the neck, as in the climb. They are asked for in words (`say`): finding them is the check.
 */
export function drawTriads(tonic: string, rolls: readonly number[], opts: NeckOptions = {}): Step[] {
  let last: FretNote[] | undefined
  return chordsInScale(tonic, 'major').map((c, i) => {
    const pool = SETS.flatMap((set) =>
      ([0, 1, 2] as Inversion[]).flatMap((inv) =>
        triads(c.root, c.quality as TriadQuality, inv, set, opts)
          .slice(0, 1)
          .map((notes) => ({ notes, say: `strings ${set}, ${INVERSION_NAMES[inv].toLowerCase()}` })),
      ),
    ).filter((v) => !last || Math.abs(low(v.notes) - low(last)) <= REACH)
    const { notes, say } = pool[Math.floor(rolls[i]! * pool.length)]!
    last = notes
    return { symbol: c.symbol, number: c.number, notes, say }
  })
}

export const ALL_PARTS = { drums: false, bass: false, keys: false }
/** The ladder starts at 60% of its target: this one starts it at 70 bpm, as the blues drags (and its silence lasts) under that. */
export const FROM_70 = 117

export const BLUES = PROGRESSIONS.find((p) => p.name === '12-bar blues')!
export const BARS = 12
/** 2.2: the chart bars, from 0, the band sits out. */
export const SILENT = [4, 5, 6, 7]
/** The chart bar it comes back in on. */
export const BACK = 8
/** A hit this near beat 1 of bar 9, in seconds, is on it: well under the triplet 8th of a pickup (200 ms at 100 bpm). */
const ON_IT = 0.12

export interface ComeBack {
  /** The hit nearest beat 1 of bar 9, in signed ms; null when none was within a beat of it. */
  ms: number | null
  on: boolean
  /** Something was played while the band was out. */
  played: boolean
}

/** One chorus of the form: the band went out at `out` and came back at `back`; all times on the audio clock. */
export function comeBack(attacks: readonly number[], out: number, back: number, beat: number): ComeBack {
  const [near] = attacks
    .map((t) => t - back)
    .filter((d) => Math.abs(d) < beat)
    .sort((a, b) => Math.abs(a) - Math.abs(b))
  return {
    ms: near === undefined ? null : Math.round(near * 1000),
    on: near !== undefined && Math.abs(near) <= ON_IT,
    played: attacks.some((t) => t >= out && t < back - ON_IT),
  }
}

/** A chorus in words, about beat 1 of bar 9. */
export function comeBackWords({ ms, played }: ComeBack) {
  const off =
    ms === null
      ? 'no hit near it'
      : ms === 0
        ? 'right on it'
        : `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`
  return played ? off : `${off} with bars 5–8 empty`
}

/**
 * 2.2's check: three choruses, each with a hit on beat 1 of bar 9 and something played in the silent bars. The mic can't
 * tell bar 9 from bar 8 (a player who strums every beat hits both), so the player says whether they knew it. Before
 * latency is calibrated the mic can't time them, so the player grades it by ear.
 * shortcut: through a speaker the mic also hears the band come back and takes it for the hit; the page asks for
 * headphones until onsets are gated on the band's own echo.
 */
export function formCheck(take: Take, gate: number): CardResult {
  if (!take.timed) return BY_EAR
  const attacks = take.frames.filter((f) => f.onset && f.rms >= gate).map((f) => f.t)
  const choruses = take.bars.flatMap((b, i) => {
    const out = take.bars[i - SILENT.length]
    return b.index % BARS === BACK && out
      ? [comeBack(attacks, out.time, b.time, b.length / take.feel.beats)]
      : []
  })
  const good = choruses.filter((c) => c.on && c.played).length
  return {
    pass: false,
    ...(choruses.length >= 3 && good === choruses.length && { self: true }),
    detail: `On beat 1 of bar 9 in ${good} of ${choruses.length} choruses${choruses.length ? ` (${choruses.map(comeBackWords).join(', ')})` : ''}`,
  }
}

const SHELL_STRINGS = ['6,4,3', '5,4,3']

/**
 * 2.6's chorus: the 12-bar blues in three-note shells (1 3 b7) on strings 6-4-3 and 5-4-3, one shape a chord, chosen
 * so the hand moves the fewest frets between the three (a tie goes to the lower place). No open strings: lifting the
 * hand is what cuts the chord short.
 */
export function bluesShells(tonic: string, opts: NeckOptions = {}): Step[] {
  const { capo } = neck(opts)
  const chart = realize(parseBars(BLUES.text).flat(), tonic)
  const names = ['17', '47', '57']
  const [ones, fours, fives] = names.map((number) => {
    const c = chart.find((x) => x.number === number)!
    return voicings(c.root, c.quality, { ...opts, type: 'shell' })
      .filter(
        (v) =>
          SHELL_STRINGS.includes(v.notes.map((n) => n.string).join()) && v.notes.every((n) => n.fret > capo),
      )
      .map((v) => v.notes)
  })
  let best: { notes: FretNote[][]; cost: [number, number] } | undefined
  for (const one of ones!)
    for (const four of fours!)
      for (const five of fives!) {
        const [a, b, c] = [low(one), low(four), low(five)]
        const cost: [number, number] = [Math.abs(a - b) + Math.abs(a - c) + Math.abs(b - c), a + b + c]
        if (!best || cost[0] < best.cost[0] || (cost[0] === best.cost[0] && cost[1] < best.cost[1]))
          best = { notes: [one, four, five], cost }
      }
  const { notes } = best ?? { notes: [] }
  return notes.length
    ? chart.map((c) => ({ symbol: c.symbol, number: c.number, notes: notes[names.indexOf(c.number)]! }))
    : []
}
