import type { Song } from '../../theory/song'

/** Reads a Guitar Pro or MusicXML file into the app's own song. Throws an error in plain words when it can't. */
export function readSongFile(file: File): Promise<Song> {
  return Promise.reject(new Error(`Can't read ${file.name} yet.`))
}
