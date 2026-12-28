import type { Mix, ScheduledBar } from '../../audio/player'
import type { Song } from '../../theory/song'

/** What to play. A change lands on the next bar; a new `order` starts over. */
export interface SongPlay {
  song: Song
  /** Written bars in the order to play them: `playOrder(song.bars)`, or a loop's bars. */
  order: readonly number[]
  /** Go round again at the end. */
  loop: boolean
  /** 1 = as written, 0.5 = half as fast; the pitch stays. */
  speed: number
  /** The tracks that sound, by their place in `song.tracks`. */
  tracks: readonly number[]
  /** The band's muted parts (it plays when the song has a `style`). */
  mute: Record<Mix, boolean>
  click: boolean
  countIn: boolean
}

/** Where the song is now. */
export interface SongSpot {
  /** Its place in `order`, going on past the end when it loops; -1 in the count-in. */
  step: number
  /** The written bar, -1 in the count-in, and the ticks since it began. */
  bar: number
  tick: number
}

export interface SongPlayer {
  spot: SongSpot | null
  playing: boolean
  /** From a place in `order` (0 without it). */
  play: (from?: number) => void
  stop: () => void
  /** The bars scheduled so far, on the audio clock: `index` is the place in `order`, going on past the end. */
  bars: () => readonly ScheduledBar[]
}

export function useSong(play: SongPlay): SongPlayer {
  void play
  return { spot: null, playing: false, play: () => {}, stop: () => {}, bars: () => [] }
}
