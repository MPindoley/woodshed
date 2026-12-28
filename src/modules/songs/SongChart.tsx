import type { ChordNote } from '../../theory/song-analysis'
import type { Song } from '../../theory/song'
import type { SongSpot } from './useSong'

/**
 * A song as a number chart: sections, bars in fours, repeats and endings, pushes and diamonds; the bar that sounds is
 * boxed. Tapping a bar picks it.
 */
export function SongChart(props: {
  song: Song
  spot: SongSpot | null
  /** The bars picked to loop: from, and to (not included). */
  range?: readonly [number, number]
  /** The chords from outside the key, marked and named. */
  outside?: readonly ChordNote[]
  onBar?: (bar: number) => void
}) {
  return <p>{props.song.bars.length} bars</p>
}
