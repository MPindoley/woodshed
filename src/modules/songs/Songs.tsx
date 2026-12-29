import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { deleteSong, findSong, playedSong, saveSong, setDraft, useDrafts, useSongs } from '../../data/songs'
import type { Song } from '../../theory/song'
import { Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { useHarmony } from '../harmony/store'
import { carryDraft } from './chart'
import { ChartEditor } from './ChartEditor'
import { CompSong } from './CompSong'
import { SongList } from './SongList'
import { SongView } from './SongView'

/**
 * The Song Workshop: the list, a song at `?song=<id>`, and in a song's place its comping (`&do=comp`) or its chart being
 * typed (`&do=edit`; a new one at `?do=new`), so the browser's Back always goes one step out.
 */
export function Songs() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { state } = useLocation() as { state: { list?: true } | null }
  const id = params.get('song')
  const doing = params.get('do')
  /** The song at the address, once read: undefined when it isn't on this device. */
  const [found, setFound] = useState<{ id: string; song?: Song } | null>(null)
  const loop = useSongs((s) => (id ? s.views[id]?.loop : null))

  useEffect(() => {
    if (!id) return
    let live = true
    findSong(id)
      .catch(() => undefined) // no IndexedDB: nothing saved
      .then((song) => live && setFound({ id, ...(song && { song }) }))
    return () => void (live = false)
  }, [id])
  // On a phone the page before may have been scrolled far down.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [id, doing])

  /** One step in; Back takes it out again. */
  const go = (to: Record<string, string>) => setParams(to, { state: { list: true } })
  /** One step out: to the history entry it came from, when it came from inside the page. */
  const out = (to: Record<string, string>) => (state?.list ? navigate(-1) : setParams(to, { replace: true }))
  const open = (song: Song) => {
    setFound({ id: song.id, song })
    go({ song: song.id })
  }

  if (doing === 'new')
    return (
      <ChartEditor
        onBack={() => out({})}
        onSaved={(song) => {
          setFound({ id: song.id, song })
          // In the editor's place: Back from the new song goes to the list.
          setParams({ song: song.id }, { replace: true, state })
        }}
      />
    )
  if (!id) return <SongList onOpen={open} onType={() => go({ do: 'new' })} />
  if (found?.id !== id) return <Page title="Songs">{null}</Page>
  const { song } = found
  if (!song)
    return (
      <Page title="Songs">
        <section className="flex flex-col items-start gap-4">
          <p className="text-lg">This song isn&rsquo;t on this device. It may have been deleted.</p>
          <Button variant="primary" size="lg" onClick={() => setParams({}, { replace: true })}>
            All songs
          </Button>
        </section>
      </Page>
    )
  if (doing === 'edit' && song.source === 'typed')
    return (
      <ChartEditor
        song={song}
        onBack={() => out({ song: id })}
        onSaved={(next) => {
          setFound({ id, song: next })
          out({ song: id })
        }}
      />
    )
  if (doing === 'comp')
    return (
      <CompSong
        song={song}
        range={loop && loop[1] <= song.bars.length ? loop : [0, song.bars.length]}
        onDone={() => out({ song: id })}
      />
    )
  return (
    <SongView
      key={id}
      song={song}
      onBack={() => out({})}
      onPlay={() => playedSong(id)}
      onEdit={() => go({ song: id, do: 'edit' })}
      onComp={() => go({ song: id, do: 'comp' })}
      onChange={async (next) => {
        await saveSong(next)
        const draft = useDrafts.getState().drafts[id]
        if (draft) setDraft(id, carryDraft(draft, song, next, useHarmony.getState().numbering))
        setFound({ id, song: next })
      }}
      onDelete={async () => {
        await deleteSong(id)
        out({})
      }}
    />
  )
}
