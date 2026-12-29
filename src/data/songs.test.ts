import 'fake-indexeddb/auto'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { SONG } from '../theory/song.fixture'
import { db, NOT_SAVING } from './db'
import {
  deleteSong,
  findSong,
  listSongs,
  playedSong,
  sameSong,
  saveSong,
  setDraft,
  setView,
  useDrafts,
  useSongs,
  type Draft,
} from './songs'

// The store writes to localStorage, which Node has none of.
vi.hoisted(() => {
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.songs.clear()
  useSongs.setState({ last: null, views: {} })
  useDrafts.setState({ drafts: {} })
})
afterAll(() => db.delete())

const draft = (text: string): Draft => ({
  ...{ title: 'Porch', key: 'C', time: [4, 4], bpm: 90, style: 'pop' },
  text,
})

describe('his songs', () => {
  it('saves, lists the newest first, finds one and says nothing of one that is gone', async () => {
    await saveSong({ ...SONG, id: 'a', time: 1 })
    await saveSong({ ...SONG, id: 'b', time: 2 })
    expect((await listSongs()).map((s) => s.id)).toEqual(['b', 'a'])
    expect(await findSong('a')).toEqual({ ...SONG, id: 'a', time: 1 })
    expect(await findSong('gone')).toBeUndefined()
  })

  it('takes everything it kept of a deleted song with it', async () => {
    await saveSong({ ...SONG, id: 'a' })
    playedSong('a')
    setView('a', { speed: 0.5 })
    setView('b', { speed: 0.7 })
    setDraft('a', draft('1'))
    setDraft('new', draft('1 4'))
    await deleteSong('a')
    expect(await listSongs()).toEqual([])
    expect(useSongs.getState()).toEqual({ last: null, views: { b: { speed: 0.7 } } })
    expect(useDrafts.getState().drafts).toEqual({ new: draft('1 4') })
  })

  it('keeps all of a song it could not delete, and says so in plain words', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    setView('a', { speed: 0.5 })
    vi.spyOn(db.songs, 'delete').mockRejectedValueOnce(new Error('blocked'))
    await expect(deleteSong('a')).rejects.toThrow(NOT_SAVING)
    expect(useSongs.getState().views).toEqual({ a: { speed: 0.5 } })
  })

  it('says in plain words why a song was not saved', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const put = vi.spyOn(db.songs, 'put')
    put.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'QuotaExceededError' }))
    await expect(saveSong(SONG)).rejects.toThrow(/no room on this device for a song of .* MB/)
    // Dexie wraps the reason of a transaction that was aborted.
    put.mockRejectedValueOnce(
      Object.assign(new Error('x'), { name: 'AbortError', inner: { name: 'QuotaExceededError' } }),
    )
    await expect(saveSong(SONG)).rejects.toThrow(/no room/)
    put.mockRejectedValueOnce(new Error('blocked'))
    await expect(saveSong(SONG)).rejects.toThrow(NOT_SAVING)
  })
})

describe('how he left a song', () => {
  it('is kept by song, one change at a time', () => {
    setView('a', { speed: 0.5 })
    setView('a', { loop: [4, 8] })
    setView('b', { view: 'tab' })
    expect(useSongs.getState().views).toEqual({ a: { speed: 0.5, loop: [4, 8] }, b: { view: 'tab' } })
  })
})

describe('a chart being typed', () => {
  const store = new Map<string, string>()
  /** A tab of the browser: its own copy of the stores, over the one storage. */
  const tab = async () => {
    vi.resetModules()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    })
    const heard: ((e: { key: string }) => void)[] = []
    vi.stubGlobal('addEventListener', (_: string, fn: (typeof heard)[number]) => heard.push(fn))
    const hear = () =>
      ['woodshed-songs', 'woodshed-drafts'].forEach((key) => heard.forEach((f) => f({ key })))
    return { ...(await import('./songs')), hear }
  }

  it('is safe from a song played, and a chart typed, in a tab that has not heard of it', async () => {
    const [a, b] = [await tab(), await tab()]
    a.setDraft('new', draft('1 4'))
    b.playedSong('x')
    b.setView('x', { speed: 0.5 })
    b.setDraft('y', draft('6-'))
    expect((await tab()).useDrafts.getState().drafts).toEqual({ new: draft('1 4'), y: draft('6-') })
    // The news of the other tab comes while he types on: his last word stays.
    a.setDraft('new', draft('1 4 5'))
    a.hear()
    expect(a.useDrafts.getState().drafts.new).toEqual(draft('1 4 5'))
    expect(a.useSongs.getState()).toEqual({ last: 'x', views: { x: { speed: 0.5 } } })
    // The other tab opens it as it is now, not from its old copy.
    b.hear()
    expect(b.useDrafts.getState().drafts.new).toEqual(draft('1 4 5'))
  })

  it('is found where the first ones were kept', async () => {
    store.clear()
    const state = { last: null, views: {}, drafts: { new: draft('1 5') } }
    store.set('woodshed-songs', JSON.stringify({ state, version: 1 }))
    expect((await tab()).useDrafts.getState().drafts).toEqual({ new: draft('1 5') })
    ;(await tab()).setDraft('new')
    expect((await tab()).useDrafts.getState().drafts).toEqual({})
  })
})

describe('sameSong', () => {
  it('knows a file again, renamed or counted from another key', () => {
    const counted = {
      ...SONG,
      id: 'other',
      title: 'Mine',
      key: { tonic: 'E', mode: 'minor' as const },
      // The same chords from E: G is its b3, C its b6, D its b7, E its 1.
      bars: SONG.bars.map((b) => ({
        ...b,
        chords: b.chords.map((c) => ({
          ...c,
          degree: { '1': 'b3', '4': 'b6', '5': 'b7', '6': '1' }[c.degree]!,
        })),
      })),
    }
    expect(sameSong(SONG, counted)).toBe(true)
  })

  it('tells apart songs with other notes, chords or lengths', () => {
    const { bars, tracks } = SONG
    expect(sameSong(SONG, { ...SONG, bars: bars.slice(1) })).toBe(false)
    expect(sameSong(SONG, { ...SONG, tracks: [] })).toBe(false)
    const other = tracks[0]!.bars.map((beats, i) => (i ? beats : beats.slice(1)))
    expect(sameSong(SONG, { ...SONG, tracks: [{ ...tracks[0]!, bars: other }] })).toBe(false)
    expect(
      sameSong(SONG, { ...SONG, bars: bars.map((b, i) => (i ? b : { ...b, chords: bars[1]!.chords })) }),
    ).toBe(false)
  })
})
