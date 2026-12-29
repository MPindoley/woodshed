import { describe, expect, it } from 'vitest'
import { suggestChords } from './harmonize'
import { formatBars } from './numbers'
import type { GridTone } from './pulse'
import type { Key } from './types'

const C: Key = { tonic: 'C', mode: 'major' }
const Am: Key = { tonic: 'A', mode: 'minor' }

/** Bars of [midi, length in 16ths]. */
const tune = (...bars: [number, number][][]): GridTone[] =>
  bars.flatMap((bar, b) => {
    let at = b * 16
    return bar.map(([midi, dur]) => ({ midi, at: (at += dur) - dur, dur }))
  })
const rows = (tones: GridTone[], key: Key) =>
  Object.fromEntries(suggestChords(tones, key).map((s) => [s.name, formatBars(s.chords.map((c) => [c]))]))

describe('suggestChords', () => {
  it('gives a tune made of chord tones those chords', () => {
    const notes = tune(
      [
        [64, 4],
        [67, 4],
        [72, 8],
      ], // E G C
      [
        [69, 8],
        [72, 8],
      ], // A C
      [
        [71, 8],
        [74, 8],
      ], // B D
      [[72, 16]], // C
    )
    expect(rows(notes, C).Plain).toBe('1 4 5 1')
  })
  it('ends on the 5 when the tune stops in the air', () => {
    const notes = tune(
      [
        [64, 8],
        [67, 8],
      ],
      [[69, 16]],
      [
        [65, 8],
        [69, 8],
      ],
      [[74, 16]],
    )
    expect(rows(notes, C).Plain).toMatch(/^1 .* 5$/)
  })
  it('hears a borrowed 4- in a b6 going home', () => {
    const notes = tune([[67, 16]], [[69, 16]], [[68, 16]], [[67, 16]])
    expect(rows(notes, C).Color).toMatch(/4- 1$/)
  })
  it('takes a secondary dominant only where it leads', () => {
    // G G# A: the 5 of the 6-.
    const notes = tune([[67, 16]], [[68, 16]], [[69, 16]], [[72, 16]])
    expect(rows(notes, C).Color).toMatch(/^1 37 6-7 /)
  })
  it('stays in a minor key, with the major 5 for a raised 7', () => {
    const notes = tune(
      [
        [69, 8],
        [72, 8],
      ],
      [[74, 16]],
      [
        [71, 8],
        [68, 8],
      ],
      [[69, 16]],
    )
    const got = rows(notes, Am)
    expect(got.Plain).toMatch(/^1- 4- .* 1-$/)
    expect(got.Color).toMatch(/57 1-$/)
  })
  it('gives each bar a chord, silent bars and held notes too', () => {
    const [plain] = suggestChords([{ midi: 72, at: 0, dur: 40 }], C, { count: 4 })
    expect(plain!.chords).toHaveLength(4)
    expect(suggestChords([], C)).toEqual([])
    expect(suggestChords([], C, { count: 4 })[0]!.chords).toHaveLength(4)
  })
  it('leaves the pickup to the bar it leads to', () => {
    const notes = [{ midi: 67, at: -4, dur: 4 }, ...tune([[72, 16]], [[72, 16]])]
    expect(suggestChords(notes, C)[0]!.chords).toHaveLength(2)
  })
  it('gives no row twice', () => {
    const all = suggestChords(tune([[60, 16]]), C).map((s) => formatBars(s.chords.map((c) => [c])))
    expect(new Set(all).size).toBe(all.length)
  })
})
