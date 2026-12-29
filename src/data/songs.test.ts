import 'fake-indexeddb/auto'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { SONG } from '../theory/song.fixture'
import { db, NOT_SAVING } from './db'
import { deleteSong, findSong, listSongs, playedSong, sameSong, saveSong, setView, useSongs } from './songs'

// The store writes to localStorage, which Node has none of.
vi.hoisted(() => {
  vi.stubGlobal('window', globalThis)
  vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => {} })
})

afterEach(async () => {
  vi.restoreAllMocks()
  await db.songs.clear()
  useSongs.setState({ last: null, views: {}, drafts: {} })
})
afterAll(() => db.delete())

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
    await deleteSong('a')
    expect(await listSongs()).toEqual([])
    expect(useSongs.getState()).toMatchObject({ last: null, views: { b: { speed: 0.7 } } })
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
