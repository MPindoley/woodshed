import { memo, useState } from 'react'
import { STYLES, type StyleId } from '../../audio/styles'
import { useDrafts } from '../../data/songs'
import { realize } from '../../theory/numbers'
import type { Song } from '../../theory/song'
import type { ChordNote, detectKeys } from '../../theory/song-analysis'
import { recount, transpose } from '../../theory/song-chart'
import { MAJOR_KEYS, relativeMinor } from '../../theory/scales'
import type { Key } from '../../theory/types'
import { Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Select, TextInput } from '../../ui/Field'
import { music } from '../../ui/music'
import { Status } from '../../ui/Verdict'
import { asKey, KEY_OPTIONS } from '../harmony/store'
import { CapoLine } from '../harmony/CapoLine'
import { AskFirst } from './AskFirst'
import { hasChords, keyId, keyName, keyWords, sureWords } from './chart'

const same = (k: Key) => k

/** What the song page folds away: its key, its band, the chords from outside it, its name and what the file left out. */
export const SongFolds = memo(function SongFolds(props: {
  song: Song
  /** The key it sounds in most, and how sure that is. */
  guess?: KeyGuess
  outside: readonly ChordNote[]
  onEdit: () => void
  onChange: (next: Song) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const { song, outside } = props
  const own = song.source !== 'piece'
  const [error, setError] = useState('')
  const say = (done: Promise<void>) =>
    void done.then(
      () => setError(''),
      (e: Error) => setError(e.message),
    )
  const change = (next: Song) => say(props.onChange(next))
  return (
    <div className="flex flex-col">
      <p role="alert" className="pb-3 text-base empty:hidden">
        {error && `✗ ${error}`}
      </p>
      <KeyFold song={song} guess={props.guess} onChange={own ? change : undefined} />
      {own && hasChords(song) && <BandFold song={song} onChange={change} />}
      {outside.length > 0 && <OutsideFold song={song} outside={outside} />}
      {!!song.left?.length && (
        <Disclosure label="About this file">
          <ul className="flex list-disc flex-col gap-1 pl-5 text-base">
            {song.left.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </Disclosure>
      )}
      {own && (
        <OwnFold song={song} onEdit={props.onEdit} onChange={change} onDelete={() => say(props.onDelete())} />
      )}
    </div>
  )
})

type KeyGuess = ReturnType<typeof detectKeys>[number]

function KeyFold(props: { song: Song; guess?: KeyGuess; onChange?: (next: Song) => void }) {
  const { song, guess, onChange } = props
  const id = keyId(song.key)
  const other = guess && guess.sure >= 0.6 && keyId(guess.key) !== id ? guess : undefined
  const options = KEY_OPTIONS.map(([k, name]) => [k as string, music(name)] as const)
  // A file may be written in a key the app doesn't offer.
  const keys = options.some(([k]) => k === id) ? options : [[id, keyName(song.key)] as const, ...options]
  const tonics = song.key.mode === 'major' ? MAJOR_KEYS : MAJOR_KEYS.map(relativeMinor)
  const typed = !song.tracks.length
  // A piece in the key it says: nothing to change, and nothing to add.
  if (!onChange && !typed && !other) return null
  return (
    <Disclosure label="Key" summary={keyWords(song, guess)}>
      {other && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p className="text-base">
            It sounds more like {keyName(other.key)} ({sureWords(other.sure)}).
          </p>
          {onChange && (
            <Button size="sm" onClick={() => onChange(recount(song, other.key))}>
              Count it from {music(other.key.tonic)}
            </Button>
          )}
        </div>
      )}
      {onChange && (
        <div className="flex flex-wrap gap-x-5 gap-y-3">
          <Select
            label="Its home key (the music stays, the numbers change)"
            value={id}
            options={keys}
            onChange={(k) => onChange(recount(song, asKey(k)))}
          />
          {typed && (
            <Select
              label="Play it in (the numbers stay, the music moves)"
              value={song.key.tonic}
              options={[...new Set([song.key.tonic, ...tonics])].map(
                (t) => [t, keyName({ ...song.key, tonic: t })] as const,
              )}
              onChange={(t) => onChange(transpose(song, t))}
            />
          )}
        </div>
      )}
      {typed && <CapoLine keyOf={song.key} bars={song.bars.map((b) => [...b.chords])} from={same} />}
    </Disclosure>
  )
}

const STYLE_OPTIONS = (Object.keys(STYLES) as StyleId[]).map((id) => [id, STYLES[id].name] as const)

function BandFold({ song, onChange }: { song: Song; onChange: (next: Song) => void }) {
  const { style, ...bare } = song
  return (
    <Disclosure label="Band" summary={style ? STYLES[style].name : 'none'}>
      <div className="max-w-sm">
        <Select<StyleId | ''>
          label="It plays the song’s chords"
          value={style ?? ''}
          options={[...(song.tracks.length ? ([['', 'No band']] as const) : []), ...STYLE_OPTIONS]}
          onChange={(s) => onChange(s ? { ...song, style: s } : bare)}
        />
      </div>
    </Disclosure>
  )
}

/** Each chord from outside the key once, with what it is and the bars it is in. */
function OutsideFold({ song, outside }: { song: Song; outside: readonly ChordNote[] }) {
  const found = new Map<string, { symbol: string; words: string; bars: number[] }>()
  for (const { bar, chord, words } of outside) {
    const [c] = realize([song.bars[bar]!.chords[chord]!], song.key.tonic)
    const id = `${c!.symbol} ${words}`
    const seen = found.get(id) ?? { symbol: c!.symbol, words, bars: [] }
    if (!seen.bars.includes(bar + 1)) seen.bars.push(bar + 1)
    found.set(id, seen)
  }
  const list = [...found.values()]
  return (
    <Disclosure label="Outside the key" summary={music(list.map((c) => c.symbol).join(', '))}>
      <ul className="flex flex-col gap-1 text-base">
        {list.map((c) => (
          <li key={`${c.symbol} ${c.words}`}>
            <b className="font-extrabold">{music(c.symbol)}</b>: {music(c.words)}{' '}
            <span className="text-muted">
              · {c.bars.length > 1 ? 'bars' : 'bar'} {c.bars.join(', ')}
            </span>
          </li>
        ))}
      </ul>
    </Disclosure>
  )
}

function OwnFold(props: {
  song: Song
  onEdit: () => void
  onChange: (next: Song) => void
  onDelete: () => void
}) {
  const { song } = props
  const [title, setTitle] = useState(song.title)
  const [before] = useState(song.title)
  const name = title.trim()
  const unsaved = useDrafts((s) => !!s.drafts[song.id])
  return (
    <Disclosure
      label={song.source === 'typed' ? 'Edit, rename or delete' : 'Rename or delete'}
      summary={unsaved && 'unsaved changes'}
    >
      {song.source === 'typed' && (
        <Button className="self-start" onClick={props.onEdit}>
          {unsaved ? 'Edit the chart: unsaved changes' : 'Edit the chart'}
        </Button>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (name && name !== song.title) props.onChange({ ...song, title: name })
        }}
      >
        <TextInput label="Title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        <Button type="submit" aria-disabled={!name || name === song.title}>
          Rename
        </Button>
        <Status className="self-center text-base text-muted">
          {song.title !== before && name === song.title && 'Renamed.'}
        </Status>
      </form>
      <AskFirst
        action="Delete"
        question={`Delete “${song.title}”? What you played stays in your history.`}
        keep="Keep it"
        onYes={props.onDelete}
      />
    </Disclosure>
  )
}
