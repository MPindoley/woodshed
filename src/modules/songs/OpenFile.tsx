import { useRef, useState } from 'react'
import { listSongs, sameSong, saveSong } from '../../data/songs'
import type { Song } from '../../theory/song'
import { Button } from '../../ui/Button'
import { Status } from '../../ui/Verdict'
import { finishSong } from './chart'
import { readSongFile } from './importSong'

/**
 * Opens a file he owns: read, saved, shown (if he is still on the page). A song he has already is never replaced: he
 * picks. The input takes any file, as Android greys out the endings it doesn't know; the reader decides by what is inside.
 */
export function OpenFile({ primary, onOpen }: { primary: boolean; onOpen: (song: Song) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [state, setState] = useState<{ reading?: string; error?: string; twin?: { had: Song; now: Song } }>(
    {},
  )
  /**
   * Saves it and shows it, unless he has left the page he asked on: a file may take seconds to read, and he may be
   * playing something else by then. The address says so at once; this component is still mounted for a moment.
   */
  const keep = async (song: Song, asked: string) => {
    await saveSong(song)
    if (location.href === asked) onOpen(song)
  }
  const failed = (e: unknown) => setState({ error: (e as Error).message })
  const read = async (file: File) => {
    const asked = location.href
    setState({ reading: file.name })
    const now = finishSong(await readSongFile(file))
    // Without a list (no IndexedDB) saving says why.
    const had = (await listSongs().catch((): Song[] => [])).find((s) => sameSong(s, now))
    if (had) setState({ twin: { had, now } })
    else await keep(now, asked)
  }

  const { twin } = state
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        aria-label="A Guitar Pro or MusicXML file"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = '' // so the same file can be picked again
          if (file) void read(file).catch(failed)
        }}
      />
      <Button
        variant={primary ? 'primary' : 'secondary'}
        size="lg"
        aria-disabled={!!state.reading}
        onClick={() => !state.reading && input.current?.click()}
      >
        Open a file
      </Button>
      {/* Under the row of buttons this one stands in. */}
      <Status className="order-1 col-span-full w-full text-base wrap-anywhere">
        {state.reading && `Reading ${state.reading}…`}
        {state.error && `✗ ${state.error}`}
        {twin && (
          <span className="flex flex-wrap items-center gap-2">
            <span className="w-full">
              You have this one already: <b>{twin.had.title}</b>. Open it, or keep both?
            </span>
            <Button onClick={() => onOpen(twin.had)}>Open it</Button>
            <Button
              onClick={() => {
                setState({}) // a second tap would keep a third
                void keep(twin.now, location.href).catch(failed)
              }}
            >
              Keep both
            </Button>
          </span>
        )}
      </Status>
    </>
  )
}
