import { describe, expect, it } from 'vitest'
import { parseBars, realize } from './numbers'
import { PROGRESSIONS, chartFor, moveChart } from './progressions'
import type { Key } from './types'

describe('progression library', () => {
  it('every entry parses', () => {
    for (const p of PROGRESSIONS) expect(parseBars(p.text).length, p.name).toBeGreaterThan(0)
  })

  it('spells the blues and the secondary dominants in a key', () => {
    const symbols = (name: string, tonic: string) =>
      realize(parseBars(PROGRESSIONS.find((p) => p.name === name)!.text).flat(), tonic).map((c) => c.symbol)
    expect(symbols('12-bar blues', 'A').slice(0, 5)).toEqual(['A7', 'D7', 'A7', 'A7', 'D7'])
    expect(symbols('Secondary dominants', 'C')).toEqual(['C', 'E7', 'Am', 'C7', 'F', 'D7', 'G7', 'C'])
    expect(symbols('Borrowed b6 b7', 'G')).toEqual(['G', 'Eb', 'F', 'G'])
  })
})

describe('library charts in a minor key', () => {
  const Am: Key = { tonic: 'A', mode: 'minor' }
  const A: Key = { tonic: 'A', mode: 'major' }
  const named = (name: string) => PROGRESSIONS.find((p) => p.name === name)!
  const symbols = (text: string, tonic: string) =>
    realize(parseBars(text).flat(), tonic)
      .map((c) => c.symbol)
      .join(' ')

  // Hand-written reference: name, then the chords in A minor.
  const table = [
    ['12-bar blues', 'Am7 Dm7 Am7 Am7 Dm7 Dm7 Am7 Am7 F7 E7 Am7 E7'],
    ['Slow 12-bar blues', 'Am7 Dm7 Am7 Am7 Dm7 Dm7 Am7 Am7 F7 E7 Am7 Am7 E7'],
    ['2- 5 1', 'Bm7b5 E7 Am7 Am7'],
    ['Funk vamp: 1-7 47', 'Am7 Am7 D7 D7'],
    ['Minor home: 6- 4 1 5', 'Am F C G'],
    ['Pop: 1 5 6- 4', 'C G Am F'],
    ['Pop: 1 4 6- 5', 'C F Am G'],
    ['Pop: 4 1 5 6-', 'F C G Am'],
  ] as const
  it.each(table)('%s in A minor is %s, however the key is numbered', (name, chords) => {
    expect(symbols(chartFor(named(name), Am, 'tonic')!, 'A')).toBe(chords)
    expect(symbols(chartFor(named(name), Am, 'relative')!, 'C')).toBe(chords)
  })

  it('hides the charts that are at home in a major key only', () => {
    const shown = PROGRESSIONS.filter((p) => chartFor(p, Am, 'relative')).map((p) => p.name)
    expect(new Set(shown)).toEqual(new Set(table.map(([name]) => name)))
    expect(PROGRESSIONS.every((p) => chartFor(p, A, 'relative') === p.text)).toBe(true)
  })

  it('takes a library chart along when the key changes mode, and leaves a typed one', () => {
    const blues = named('12-bar blues').text
    expect(moveChart(blues, A, Am, 'tonic')).toBe('1-7 4-7 1-7 1-7 4-7 4-7 1-7 1-7 b67 57 1-7 57')
    expect(moveChart(chartFor(named('12-bar blues'), Am, 'relative')!, Am, A, 'relative')).toBe(blues)
    expect(moveChart(blues, A, { tonic: 'E', mode: 'major' }, 'relative')).toBe(blues)
    expect(moveChart('1 4 2- 5', A, Am, 'relative')).toBe('1 4 2- 5')
    expect(moveChart('1 b7 4 1', A, Am, 'relative')).toBe('1 b7 4 1')
  })
})
