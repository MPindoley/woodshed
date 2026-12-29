// What a file says over its bars: repeats and endings, the tempo and the chord names.
import type { model } from '@coderline/alphatab'
import type { SongBar, SongChord } from '../../../theory/song'
import { readChordName } from '../../../theory/chord-name'
import { countFrom } from '../../../theory/numbers'
import type { Key } from '../../../theory/types'
import type { Placed } from './score-time'

const LONGEST_NAME = 120

/** A name from the file: untrusted text, on one line. */
export const text = (s: string | null | undefined) =>
  [...(s ?? '').replace(/\s+/g, ' ').trim()].slice(0, LONGEST_NAME).join('')

/** Repeats and endings, in the way `playOrder` reads them. */
export function repeatsOf(score: model.Score): Pick<SongBar, 'open' | 'close' | 'endings'>[] {
  const bars = score.masterBars.map((m) => ({
    open: m.isRepeatStart,
    close: m.repeatCount > 1 ? m.repeatCount : 0,
    endings: [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => m.alternateEndings & (1 << b)).map((b) => b + 1),
  }))
  // An ending may be marked on its first bar only: it runs to its sign, or to the next ending.
  bars.forEach((bar, i) => {
    const before = bars[i - 1]
    const next = bars.slice(i).find((b) => b.open || b.endings.length || b.close)
    if (before?.endings.length && !before.close && next && !next.open && !bar.endings.length)
      bar.endings = before.endings
  })
  // Endings with no repeat around them would never be played.
  let from = 0
  for (let i = 1; i <= bars.length; i++) {
    if (i < bars.length && !bars[i]!.open) continue
    const part = bars.slice(from, i)
    if (!part.some((b) => b.close)) part.forEach((b) => (b.endings = []))
    from = i
  }
  bars.forEach((bar, i) => {
    const next = bars[i + 1]
    const turns = !next?.open && !!next?.endings.length && next.endings.join() !== bar.endings.join()
    if (!bar.endings.length || !(bar.close || turns)) return
    // An ending before the last goes back even without a sign, and as often as the last ending needs.
    const after = bars.findIndex((b, j) => j > i && (b.open || !b.endings.length))
    const ahead = bars.slice(i, after < 0 ? undefined : after).flatMap((b) => b.endings)
    bar.close = Math.max(bar.close, ...ahead)
  })
  return bars.map(({ open, close, endings }) => ({
    ...(open && { open: true as const }),
    ...(close && { close }),
    ...(endings.length && { endings }),
  }))
}

/** The tempo each bar starts at. */
export function temposOf(score: model.Score, left: Set<string>): number[] {
  const playable = (v: number) => v >= 10 && v <= 500
  let bpm = playable(score.tempo) ? score.tempo : 120
  return score.masterBars.map((m) => {
    const changes = m.tempoAutomations
      .filter((a) => playable(a.value))
      .sort((a, b) => a.ratioPosition - b.ratioPosition)
    const start = changes.findLast((a) => a.ratioPosition <= 0)?.value ?? bpm
    bpm = changes.at(-1)?.value ?? bpm
    if (bpm !== start) left.add('Tempo changes in the middle of a bar: they come at the next bar line.')
    return start
  })
}

const quoted = (names: Set<string>) => [...names].slice(0, 12).join(', ') + (names.size > 12 ? '…' : '')

/** Each bar's chords, over all tracks: one a place, the first track that names one readably. */
export function chordsOf(bars: readonly Placed[][], key: Key, left: Set<string>) {
  const unread = new Set<string>()
  const simpler = new Set<string>()
  let silent = false
  const named = bars.map((bar): Pick<SongBar, 'chords' | 'silent'> => {
    const here = new Map<number, SongChord | 'none'>()
    for (const { beat, at } of bar) {
      const name = text(beat?.chord?.name)
      if (!name || here.has(at)) continue
      const chord = readChordName(name)
      if (!chord) unread.add(name)
      else here.set(at, chord === 'none' ? chord : { ...countFrom(key.tonic, chord), at })
      if (chord && chord !== 'none' && chord.simpler) simpler.add(name)
    }
    const places = [...here].sort(([a], [b]) => a - b)
    const chords = places
      .flatMap(([, c]) => (c === 'none' ? [] : [c]))
      .filter((c, i, all) => {
        const last = all[i - 1]
        return !last || last.degree !== c.degree || last.quality !== c.quality || last.bass !== c.bass
      })
    if (places[0]?.[0] === 0) silent = places[0][1] === 'none'
    const out = silent && !chords.length
    // The bar after goes on as this one ends.
    if (places.length) silent = places.at(-1)![1] === 'none'
    return { chords, ...(out && { silent: true as const }) }
  })
  if (simpler.size) left.add(`Some chords are played simpler than written: ${quoted(simpler)}.`)
  if (unread.size) left.add(`Chord names the app can’t read: ${quoted(unread)}.`)
  return named
}
