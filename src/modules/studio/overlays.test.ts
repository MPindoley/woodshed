import { describe, expect, it } from 'vitest'
import { DEFAULT_OVERLAY, buildOverlay } from './overlays'

const neck = { frets: 22, capo: 0 }

describe('Studio overlays', () => {
  it('shows only the root and the chosen interval', () => {
    const { notes, text } = buildOverlay('C', { ...DEFAULT_OVERLAY, kind: 'interval', interval: 'b3' }, neck)
    expect(new Set(notes.map((n) => `${n.note} ${n.degree}`))).toEqual(new Set(['C 1', 'Eb b3']))
    expect(text).toBe('C and its b3 (Eb)')
  })

  it('draws each neck position once when CAGED shapes overlap', () => {
    const { notes } = buildOverlay('G', { ...DEFAULT_OVERLAY, kind: 'caged' }, neck)
    const cells = notes.map((n) => `${n.string}:${n.fret}`)
    expect(new Set(cells).size).toBe(cells.length)
  })

  it('falls back to the first voicing when the chosen one does not exist', () => {
    const { text } = buildOverlay('C', { ...DEFAULT_OVERLAY, kind: 'chord', voicing: 'nope' }, neck)
    expect(text).toBe('C voiced x32010')
  })
})
