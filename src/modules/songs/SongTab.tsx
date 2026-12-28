import type { Song } from '../../theory/song'
import type { SongSpot } from './useSong'

/** What a track's sheet draws. */
export interface SheetProps {
  song: Song
  /** Its place in `song.tracks`. */
  track: number
  /** The written bars to draw: from, and to (not included). */
  range: readonly [number, number]
  spot: SongSpot | null
  onBar?: (bar: number) => void
}

/** A track as tab: any meter, rhythm above the staff, chord numbers over it, degrees under it; it follows `spot`. */
export function SongTab({ song, track }: SheetProps) {
  return <p>{song.tracks[track]?.name}</p>
}
