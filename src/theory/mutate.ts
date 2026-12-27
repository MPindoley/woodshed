// The lick mutator: new licks from one, each a tab that reads back from `formatTab` when the grid has room for its
// marks (`formatTab` throws when a bend-release outgrows the steps before the next note on its string).
import { Interval, Note } from 'tonal'
import { chord, type QualityId } from './chords'
import { degreeToInterval } from './intervals'
import { canShift, placeNotes, spellFrom, tidySlurs, type Lick, type LickNote, type NoteTech } from './licks'
import { parseNashville, realize } from './numbers'
import { SCALES, type ScaleId } from './scales'

const mod = (n: number, m: number) => ((n % m) + m) % m
const FLIP: Partial<Record<NoteTech, NoteTech>> = {
  hammer: 'pull',
  pull: 'hammer',
  'slide-up': 'slide-down',
  'slide-down': 'slide-up',
}

/** The lick later by `steps` grid steps (in 16ths an 8th is 2, a beat 4); earlier when negative, never before 0. */
export function displace(notes: readonly LickNote[], steps: number): LickNote[] {
  if (notes.some((n) => n.at + steps < 0))
    throw new RangeError(`The lick can't start ${-steps} steps earlier.`)
  return notes.map((n) => ({ ...n, at: n.at + steps }))
}

/**
 * Upside down: every interval from the first note mirrored, then snapped to the nearest scale tone (a tie goes
 * lower). The lick ends on a tone of the chord it fits, as `retarget`'s do. Slurs flip with the motion; a bend keeps
 * its size if it still ends in the scale, else takes the nearest size that does. Re-fingered where the lick sits.
 */
export function invert(
  notes: readonly LickNote[],
  tonic: string,
  { scale, fits }: Pick<Lick, 'scale' | 'fits'>,
  capo = 0,
): LickNote[] {
  const pivot = notes[0]!.midi
  const end = notes.at(-1)!.at
  const tones = SCALES[scale].formula.map((d) =>
    mod(Note.chroma(tonic)! + Interval.semitones(degreeToInterval(d))!, 12),
  )
  const c = realize(parseNashville(fits), tonic).at(-1)!
  const chordTones = chord(c.root, c.quality).notes.map((n) => Note.chroma(n.note)!)
  // The chord's tones that the scale has; all of them for a chord outside it.
  const shared = chordTones.filter((t) => tones.includes(t))
  const landings = shared.length ? shared : chordTones
  const mirrored = notes
    .map((n) => {
      const inScale = (m: number) => tones.includes(mod(m, 12))
      const lands = (m: number) => (n.at === end ? landings : tones).includes(mod(m, 12))
      const nearest = (ok: (m: number) => boolean) =>
        [0, -1, 1, -2, 2, -3, 3, -4, 4, -5, 5, -6, 6].map((d) => 2 * pivot - n.midi + d).find(ok)
      const sizes = n.bend ? [n.bend, n.bend - 1, n.bend + 1].filter((b) => b > 0) : []
      // A closing bend that is held ends on its target; every other note on its fret.
      const held = n.at === end && n.bend && !n.tech.includes('release')
      const midi = (held && nearest((m) => inScale(m) && sizes.some((b) => lands(m + b)))) || nearest(lands)!
      const bend = sizes.find((b) => (held ? lands : inScale)(midi + b))
      const tech = n.tech.filter((t) => bend || (t !== 'bend' && t !== 'release')).map((t) => FLIP[t] ?? t)
      const out: LickNote = { ...n, midi, ...spellFrom(tonic, midi, scale), tech, bend }
      if (!bend) delete out.bend
      return out
    })
    .filter((n, i, all) => all.findIndex((x) => x.at === n.at && x.midi === n.midi) === i)
  return placeNotes(mirrored, undefined, capo)
}

/**
 * The first (`from` 'start') or last ('end') `n` onsets; a double stop counts once. Cutting the front moves the rest
 * earlier by whole beats, so every note keeps its place in the beat.
 */
export function truncate(
  notes: readonly LickNote[],
  n: number,
  from: 'start' | 'end',
  perBeat = 4,
): LickNote[] {
  if (n < 1) throw new RangeError('Keep at least one note.')
  const onsets = [...new Set(notes.map((x) => x.at))].sort((a, b) => a - b)
  const keep = from === 'start' ? onsets.slice(0, n) : onsets.slice(-n)
  const shift = from === 'end' ? Math.floor(keep[0]! / perBeat) * perBeat : 0
  return tidySlurs(notes.filter((x) => keep.includes(x.at)).map((x) => ({ ...x, at: x.at - shift })))
}

/**
 * Moved to fit another chord: transposed by the smallest step (a tie goes down) that lands the last note (the top of
 * a closing double stop) on one of the chord's tones. The fingering keeps its shape, an octave off if the neck or the
 * capo needs it. Degrees stay spelled from the key's tonic, in the lick's scale (a blues ♭5, not a ♯4).
 */
export function retarget(
  notes: readonly LickNote[],
  tonic: string,
  target: { root: string; quality: QualityId },
  scale: ScaleId,
  capo = 0,
): LickNote[] {
  const last = notes.at(-1)!
  const moves = chord(target.root, target.quality).notes.map(
    (t) => mod(Note.chroma(t.note)! - last.midi + 6, 12) - 6,
  )
  const k = moves.reduce((a, b) =>
    Math.abs(b) < Math.abs(a) || (Math.abs(b) === Math.abs(a) && b < a) ? b : a,
  )
  if (k === 0) return notes.map((n) => ({ ...n }))
  const move = (d: number) =>
    notes.map((n) => ({ ...n, fret: n.fret + d, midi: n.midi + d, ...spellFrom(tonic, n.midi + d, scale) }))
  const d = [k, k + 12, k - 12].find((d) => canShift(notes, d, capo))
  return d === undefined ? placeNotes(move(k), undefined, capo) : move(d)
}
