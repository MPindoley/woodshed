// A typed chart between what Matt reads and what the song keeps, and a song's facts in words.
import { STYLES, type StyleId } from '../../audio/styles'
import type { Draft } from '../../data/songs'
import type { Song, SongBar } from '../../theory/song'
import { detectChords, detectKeys } from '../../theory/song-analysis'
import { formatSongChart, parseSongChart, recount, renumberBars, transpose } from '../../theory/song-chart'
import type { Key } from '../../theory/types'
import { music } from '../../ui/music'
import { asKey, numberedFrom, useHarmony } from '../harmony/store'
import { beatOf } from './loop'

export type Numbering = ReturnType<typeof useHarmony.getState>['numbering']

/** Typed text as the song's bars, counted from the key's own tonic. In a minor key its numbers count the way the Harmony Lab is set. */
export function readChart(text: string, key: Key, numbering: Numbering, time: SongBar['time']) {
  const from = numberedFrom(key, numbering)
  return renumberBars(parseSongChart(text, from, time), from.tonic, key.tonic)
}

/** A song's chart as text to edit: as he typed it while that still reads as these bars, else written out afresh. */
export function chartText({ text, key, bars }: Song, numbering: Numbering) {
  const time = bars[0]?.time
  try {
    if (text && JSON.stringify(readChart(text, key, numbering, time ?? [4, 4])) === JSON.stringify(bars))
      return text
  } catch {
    // It was typed in another key or numbering.
  }
  const from = numberedFrom(key, numbering)
  return formatSongChart(renumberBars(bars, key.tonic, from.tonic))
}

/** The meter a style is written in, for a chart that names none. A 12/8 blues counts as 4/4 in triplets. */
export const timeOf = (style: StyleId): SongBar['time'] => (STYLES[style].beats === 2 ? [6, 8] : [4, 4])

/** A chart Matt typed, as a new song. `bpm` counts the meter's own beats. */
export const typedSong = ({
  title,
  key,
  bpm,
  bars,
  text,
  style,
}: Pick<Song, 'title' | 'key' | 'bpm' | 'bars' | 'text'> & { style: StyleId }): Song => ({
  id: `song-${crypto.randomUUID()}`,
  title,
  source: 'typed',
  time: Date.now(),
  key,
  bpm: bpm * beatOf(bars[0]!.time),
  style,
  bars,
  tracks: [],
  text,
})

/** A draft as a song in its own key. Throws while it doesn't read. */
function draftSong(draft: Draft, numbering: Numbering) {
  const key = asKey(draft.key)
  return typedSong({ ...draft, key, bars: readChart(draft.text, key, numbering, draft.time) })
}

/** A kept draft counted the way the Harmony Lab is set now. One that doesn't read yet keeps its own count. */
export function draftNow(draft: Draft, numbering: Numbering): Draft {
  if (!draft.numbering) return { ...draft, numbering }
  if (draft.numbering === numbering) return draft
  try {
    return { ...draft, text: chartText(draftSong(draft, draft.numbering), numbering), numbering }
  } catch {
    return draft
  }
}

/**
 * A kept draft after its song changed on the song's page: the new name, band and key are the draft's too, and its text
 * says the same chords from there. One that doesn't read yet stays in its key, and one he gave another mode isn't moved.
 */
export function carryDraft(draft: Draft, was: Song, now: Song, numbering: Numbering): Draft {
  const out: Draft = {
    ...draft,
    ...(now.title !== was.title && { title: now.title }),
    ...(now.style && now.style !== was.style && { style: now.style }),
  }
  if (keyId(now.key) === keyId(was.key)) return out
  try {
    const count = draft.numbering ?? numbering
    const mine = draftSong(draft, count)
    // Moved to another tonic, the song keeps its bars; counted from another key, it has new ones.
    const moved = now.bars === was.bars
    if (moved && mine.key.mode !== now.key.mode) return out
    const next = moved ? transpose(mine, now.key.tonic) : recount(mine, now.key)
    return { ...out, key: keyId(next.key), text: chartText({ ...next, text: draft.text }, count) }
  } catch {
    return out
  }
}

/** 'G' or 'Em', as KEY_OPTIONS and `asKey` write a key. */
export const keyId = ({ tonic, mode }: Key) => tonic + (mode === 'minor' ? 'm' : '')

export const keyName = (key: Key) => music(`${key.tonic} ${key.mode}`)

/** Its tempo as he counts it: in 6/8, dotted quarters. */
export const tempoWords = ({ bpm, bars }: Pick<Song, 'bpm' | 'bars'>) =>
  `${Math.round(bpm / beatOf(bars[0]?.time ?? [4, 4]))} bpm`

export const hasChords = (song: Pick<Song, 'bars'>) => song.bars.some((b) => b.chords.length)

/** What a song can show, best first. */
export const holds = (song: Song) =>
  [
    song.tracks.some((t) => t.kind === 'strings') ? 'tab' : song.tracks.length ? 'notation' : '',
    hasChords(song) ? 'chart' : '',
  ]
    .filter(Boolean)
    .join(' and ')

/** A key's share of the evidence from which the app says it is sure. A key and its relative minor that fit alike get a half each. */
const SURE = 0.8
export const sureWords = (sure: number) => (sure >= SURE ? 'sure' : sure >= 0.6 ? 'fairly sure' : 'a guess')

/** Its key, and for a file, where the app had to find it, how sure that is: "G major (fairly sure)". */
export const keyWords = ({ key, source }: Song, guess?: { key: Key; sure: number }) =>
  keyName(key) +
  (source === 'file' && guess && keyId(guess.key) === keyId(key) ? ` (${sureWords(guess.sure)})` : '')

/**
 * A song as its file gave it, with what the file left open worked out: many carry no key (they say C major) and no chord
 * names. What the app decided is said with what it left out.
 */
export function finishSong(song: Song): Song {
  const [best] = detectKeys(song)
  const other = !!best && best.sure >= SURE && keyId(best.key) !== keyId(song.key)
  const counted = other ? recount(song, best.key) : song
  const named = detectChords(counted)
  const said = [
    ...(other
      ? [
          `It is written in ${keyName(song.key)} but sounds like ${keyName(best.key)}: the numbers count from there.`,
        ]
      : []),
    ...(!hasChords(song) && hasChords(named)
      ? ['It names no chords: the ones shown are worked out from its notes.']
      : []),
  ]
  return said.length ? { ...named, left: [...said, ...(song.left ?? [])] } : named
}
