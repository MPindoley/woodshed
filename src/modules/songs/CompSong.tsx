import type { Song } from '../../theory/song'
import { Page } from '../../ui/Page'

/** "Comp this chart": play its chords along with the band; the mic hears each chord and the time. */
export function CompSong({ song }: { song: Song; range: readonly [number, number]; onDone: () => void }) {
  return <Page title={`Comp: ${song.title}`}>{song.title}</Page>
}
