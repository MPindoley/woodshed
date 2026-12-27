import { Interval, Note } from 'tonal'
import { midiAt, neck, type NeckOptions } from './fretboard'
import type { FretNote, SpelledNote } from './types'

/**
 * Scale notes within `reach` frets of each fretted string of a chord shape: the hammer-ons, pull-offs and
 * slides around it. Low string first, then up the fret.
 */
export function embellishments(
  shape: FretNote[],
  scaleNotes: SpelledNote[],
  reach = 2,
  opts: NeckOptions = {},
): FretNote[] {
  const { tuning, frets: last, capo } = neck(opts)
  const taken = new Set(shape.map((n) => `${n.string}:${n.fret}`))
  return [...shape]
    .sort((a, b) => b.string - a.string)
    .flatMap(({ string, fret: at }) => {
      const out: FretNote[] = []
      for (let fret = Math.max(capo, at - reach); fret <= Math.min(last, at + reach); fret++) {
        const midi = midiAt(tuning, string, fret)
        const hit = scaleNotes.find((n) => Note.chroma(n.note) === midi % 12)
        if (hit && !taken.has(`${string}:${fret}`)) out.push({ string, fret, midi, ...hit })
      }
      return out
    })
}

/** 3rds on adjacent strings and 6ths with one string between, by sound and by spelling, from the shape and the notes around it. */
export function doubleStops(
  shape: FretNote[],
  scaleNotes: SpelledNote[],
  reach = 2,
  opts: NeckOptions = {},
): [FretNote, FretNote][] {
  const pool = [...shape, ...embellishments(shape, scaleNotes, reach, opts)]
  const names: Record<number, string[]> = { 1: ['3m', '3M'], 2: ['6m', '6M'] }
  return pool
    .flatMap((lo) =>
      pool
        .filter((hi) => {
          const name = Interval.distance(lo.note, hi.note)
          return (
            names[lo.string - hi.string]?.includes(name) &&
            Interval.semitones(name) === hi.midi - lo.midi &&
            Math.abs(hi.fret - lo.fret) <= 2
          )
        })
        .map((hi): [FretNote, FretNote] => [lo, hi]),
    )
    .sort(([a, b], [c, d]) => d.string - b.string || a.fret - c.fret || b.fret - d.fret)
}
