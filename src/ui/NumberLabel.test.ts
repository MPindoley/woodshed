import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ChartText } from './NumberLabel'

/** What is drawn, with raised parts in ^( ) and each chart in [ ]. */
const drawn = (text: string) =>
  renderToStaticMarkup(createElement(ChartText, { text }))
    .replace(/<span class="whitespace-nowrap">/g, '[')
    .replace(/<sup[^>]*>(.*?)<\/sup>/g, '^($1)')
    .replace(/<span[^>]*>(.*?)<\/span>/g, '$1')
    .replace(/<\/span>/g, ']')

describe('ChartText', () => {
  it('draws the chart in a line of words', () => {
    expect(drawn('Motif, over 1 5 6- 4 in Ab.')).toBe('Motif, over [1 5 6^(−) 4] in A♭.')
    expect(drawn('over borrowed b6 b7 in D')).toBe('over borrowed [♭6 ♭7] in D')
    expect(drawn('over funk vamp 1-7 47 in E')).toBe('over funk vamp [1^(−7) 4^(7)] in E')
  })
  it('draws a minor chord on its own', () => {
    expect(drawn('over borrowed 4- in Db.')).toBe('over borrowed [4^(−)] in D♭.')
  })
  it('leaves string sets, bars and counts alone', () => {
    for (const t of ['strings 4-3-2, root position', 'a 12-bar blues in A', 'box 3', 'Clean 8-bar reps'])
      expect(drawn(t)).toBe(t)
  })
})
