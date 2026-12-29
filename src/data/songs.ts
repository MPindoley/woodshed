import { Note } from 'tonal'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Mix } from '../audio/player'
import type { StyleId } from '../audio/styles'
import { degreeToInterval } from '../theory/intervals'
import { PIECES } from '../theory/pieces'
import type { Song } from '../theory/song'
import { db, NOT_SAVING } from './db'

/** The name of a failed write's cause: Dexie wraps the reason of an aborted transaction. */
const causeOf = (e: unknown) => {
  const { name, inner } = e as { name?: string; inner?: { name?: string } }
  return inner?.name ?? name
}

/** Saves a song (or its new version). Throws an error in plain words when the browser won't keep it. */
export async function saveSong(song: Song) {
  try {
    await db.songs.put(song)
  } catch (e) {
    console.warn('Could not save the song', e)
    const mb = Math.max(0.1, JSON.stringify(song).length / 1e6).toFixed(1)
    throw new Error(
      causeOf(e) === 'QuotaExceededError'
        ? `There is no room on this device for a song of ${mb} MB. Free some space, then try again.`
        : NOT_SAVING,
      { cause: e },
    )
  }
}

/**
 * Matt's own songs, newest first.
 * shortcut: reads every song whole, a few MB each at most; keep a light list beside them when there are hundreds.
 */
export const listSongs = () => db.songs.orderBy('time').reverse().toArray()

/** A piece or one of his own songs; undefined when it isn't on this device. */
export const findSong = async (id: string): Promise<Song | undefined> =>
  PIECES.find((p) => p.id === id) ?? (await db.songs.get(id))

/**
 * Removes a song and everything kept about it. Its saved attempts and takes stay in the history. Throws an error in
 * plain words when the browser won't.
 */
export async function deleteSong(id: string) {
  try {
    await db.songs.delete(id)
  } catch (e) {
    console.warn('Could not delete the song', e)
    throw new Error(NOT_SAVING, { cause: e })
  }
  useSongs.setState(({ last, views }) => ({ last: last === id ? null : last, views: without(views, id) }))
  setDraft(id)
}

const without = <T>(all: Record<string, T>, id: string) =>
  Object.fromEntries(Object.entries(all).filter(([k]) => k !== id))

/** The music alone, whatever the song is called and counted from: each chord by how it sounds, each note by its pitch. */
const music = ({ key, bars, tracks }: Song) =>
  JSON.stringify([
    bars.map((b) => [
      b.time,
      b.chords.map((c) => [
        c.at,
        Note.chroma(Note.transpose(key.tonic, degreeToInterval(c.degree))),
        c.quality,
      ]),
    ]),
    tracks.map((t) => t.bars.map((beats) => beats.map((b) => [b.at, b.dur, b.notes.map((n) => n.midi)]))),
  ])

/** Whether two songs are the same music: a file opened again, though he renamed the first or counts it in another key. */
export const sameSong = (a: Song, b: Song) =>
  a.bars.length === b.bars.length && a.tracks.length === b.tracks.length && music(a) === music(b)

/** How he left a song. Whatever is missing has its default. */
export interface SongView {
  /** 1 = as written. */
  speed: number
  /** The sheet, and the track it draws. */
  view: 'chart' | 'tab' | 'notation'
  track: number
  /** The written bars that go round: from, and to (not included); without them, the whole song. */
  loop: readonly [number, number] | null
  /** Go round again at the end. */
  again: boolean
  /** The tracks that don't sound, by their place. */
  silent: readonly number[]
  /** The band's muted parts. */
  mute: Record<Mix, boolean>
  click: boolean
  countIn: boolean
}

/** A song as it opens the first time (its view and track follow what it has). */
export const DEFAULT_VIEW: Omit<SongView, 'view' | 'track'> = {
  speed: 1,
  loop: null,
  again: false,
  silent: [],
  mute: { drums: false, bass: false, keys: false },
  click: false,
  countIn: true,
}

/** A chart being typed, kept until it is saved. */
export interface Draft {
  title: string
  /** 'G' or 'Em', as in KEY_OPTIONS. */
  key: string
  time: readonly [beats: number, unit: number]
  /** Beats a minute, as he counts them (`beatOf`). */
  bpm: number
  style: StyleId
  text: string
  /** What its numbers count from in a minor key, as the Harmony Lab was set then. Missing in the first drafts kept. */
  numbering?: 'relative' | 'tonic'
}

/** The song played last, and how he left each one. */
export const useSongs = create<{ last: string | null; views: Record<string, Partial<SongView>> }>()(
  persist(() => ({ last: null as string | null, views: {} }), { name: 'woodshed-songs', version: 1 }),
)

/**
 * The charts he is still typing, by song ('new' for a new one). Kept apart from `useSongs`: a store is saved whole, so a
 * song played in another tab would write that tab's copy of these over what he types here.
 */
export const useDrafts = create<{ drafts: Record<string, Draft> }>()(
  persist(
    // The first drafts were kept in the other store.
    () => ({ drafts: (useSongs.getState() as { drafts?: Record<string, Draft> }).drafts ?? {} }),
    { name: 'woodshed-drafts', version: 1 },
  ),
)

// Another tab saved: take it, or the next change here would put the old copy back.
globalThis.addEventListener?.('storage', (e) => {
  if (e.key === 'woodshed-songs') void useSongs.persist.rehydrate()
  if (e.key === 'woodshed-drafts') void useDrafts.persist.rehydrate()
})

export const playedSong = (id: string) => useSongs.setState({ last: id })

export const setView = (id: string, patch: Partial<SongView>) =>
  useSongs.setState(({ views }) => ({ views: { ...views, [id]: { ...views[id], ...patch } } }))

/** Keeps a chart being typed; without one, drops it. */
export function setDraft(id: string, draft?: Draft) {
  // From what is stored now: a tab that slept may not have heard of a chart typed since. (No `persist` where the
  // browser keeps nothing.)
  void (useDrafts as Partial<typeof useDrafts>).persist?.rehydrate()
  useDrafts.setState(({ drafts }) => ({
    drafts: draft ? { ...drafts, [id]: draft } : without(drafts, id),
  }))
}
