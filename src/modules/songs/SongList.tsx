import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listSongs, useDrafts, useSongs } from '../../data/songs'
import { LEVELS } from '../../practice/curriculum'
import { PIECES } from '../../theory/pieces'
import type { Song } from '../../theory/song'
import { Button } from '../../ui/Button'
import { Panel } from '../../ui/Field'
import { ChartText } from '../../ui/NumberLabel'
import { NotSaving } from '../../ui/NotSaving'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { holds, keyName, tempoWords } from './chart'
import { OpenFile } from './OpenFile'

/** His own songs and the pieces, and the two ways in. → opens the last one played. */
export function SongList(props: { onOpen: (song: Song) => void; onType: () => void }) {
  const [own, setOwn] = useState<Song[] | null>(null)
  useEffect(() => {
    let live = true
    listSongs()
      .catch((): Song[] => []) // no IndexedDB: nothing saved
      .then((s) => live && setOwn(s))
    return () => void (live = false)
  }, [])
  const lastId = useSongs((s) => s.last)
  const typing = useDrafts((s) => !!s.drafts.new)
  const last = [...PIECES, ...(own ?? [])].find((s) => s.id === lastId)
  useKeys(last ? { ArrowRight: () => props.onOpen(last) } : {})
  const levels = LEVELS.filter((l) => PIECES.some((p) => p.level === l.id))

  if (!own) return <Page title="Songs">{null}</Page>
  return (
    <Page title="Songs">
      <NotSaving />
      <section aria-label="Open a song" className="flex flex-col gap-4">
        {!own.length && (
          <p className="max-w-2xl text-lg text-pretty">
            Open a Guitar Pro or MusicXML file you own, or type a chart, and play along with it: slower, in
            loops, with its chords as numbers. Your songs stay on this device.
          </p>
        )}
        {last && (
          <Button
            variant="primary"
            size="lg"
            kbd="ArrowRight"
            className="max-w-full self-start phone:self-stretch"
            onClick={() => props.onOpen(last)}
          >
            <span className="min-w-0 truncate">Back to {last.title}</span>
          </Button>
        )}
        <div className="flex flex-wrap items-start gap-3 phone:grid phone:grid-cols-2">
          <OpenFile primary={!last} onOpen={props.onOpen} />
          <Button size="lg" onClick={props.onType}>
            {typing ? 'Finish your chart' : 'Type a chart'}
          </Button>
        </div>
      </section>
      {own.length > 0 && (
        <Panel title="Your songs">
          <Rows songs={own} />
        </Panel>
      )}
      {levels.length > 0 && (
        <Panel title="Pieces">
          <p className="max-w-2xl text-base text-muted">
            Whole tunes written for this app. Each one practices what its level teaches.
          </p>
          {levels.map((l) => (
            <section key={l.id} aria-label={`Level ${l.id}`} className="flex flex-col gap-1">
              <h3 className="text-base font-semibold text-muted">
                Level {l.id}: {l.name}
              </h3>
              <Rows songs={PIECES.filter((p) => p.level === l.id)} />
            </section>
          ))}
        </Panel>
      )}
    </Page>
  )
}

/** Each song's title over its key, its tempo and what it has (a piece: what it practices). */
function Rows({ songs }: { songs: readonly Song[] }) {
  const drafts = useDrafts((s) => s.drafts)
  return (
    <ul className="flex flex-col">
      {songs.map((s) => (
        <li key={s.id} className="border-t border-line first:border-t-0">
          <Link
            to={`/songs?song=${s.id}`}
            state={{ list: true }}
            className="flex min-h-14 flex-col justify-center py-2 hover:bg-ink/[0.07]"
          >
            <span className="text-lg font-extrabold wrap-anywhere">{s.title}</span>
            <span className="text-base text-muted">
              {keyName(s.key)} · {tempoWords(s)} · {holds(s)}
              {s.about && (
                <>
                  {' · '}
                  <ChartText text={s.about} />
                </>
              )}
              {drafts[s.id] && <span className="font-semibold text-ink"> · Unsaved changes</span>}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
