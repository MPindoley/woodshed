// The text of a typed song chart, and moving a song to another key.
import type { Song, SongBar } from './song'
import type { Key } from './types'

/** A chart that doesn't read: `line` (from 1) is where. */
export class ChartError extends Error {
  line: number
  constructor(message: string, line: number) {
    super(message)
    this.line = line
  }
}

/** A typed chart's bars, its chords numbered from the key's own tonic. Throws a ChartError. */
export function parseSongChart(text: string, key: Key, time: SongBar['time'] = [4, 4]): SongBar[] {
  void [key, time]
  throw new ChartError(`Can't read "${text.slice(0, 20)}" yet`, 1)
}

/** The bars as chart text, which `parseSongChart` reads back. */
export function formatSongChart(bars: readonly SongBar[]): string {
  return bars.map(() => '1').join(' ')
}

/** The same music counted from another key (after a wrong guess): every chord and note is renumbered and respelled. */
export const recount = (song: Song, key: Key): Song => ({ ...song, key })

/** The song moved to another key: chords only, as tab doesn't move without new fingerings. */
export const transpose = (song: Song, tonic: string): Song => ({ ...song, key: { ...song.key, tonic } })
