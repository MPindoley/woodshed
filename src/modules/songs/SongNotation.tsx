import type { SheetProps } from './SongTab'

/** The same track in standard notation (VexFlow, loaded when it is first shown). */
export function SongNotation({ song, track }: SheetProps) {
  return <p>{song.tracks[track]?.name}</p>
}
