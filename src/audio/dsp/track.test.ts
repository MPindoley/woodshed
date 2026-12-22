import { describe, expect, it } from 'vitest'
import { toPitch } from './pitch'
import { pickTracker } from './track'
import { HOP } from './track.fixture'

const at = (i: number) => i * HOP
const frame = (i: number, freq: number | null, onset = false, clarity = 0.95) => ({
  t: at(i),
  pitch: freq === null ? null : toPitch(freq, clarity),
  onset: onset ? at(i) : null,
})

describe('pick tracker', () => {
  it('collects a pick as fractional MIDI and ends it after a quarter second without a clear pitch', () => {
    const next = pickTracker()
    expect(next(frame(0, 440, true)).track).toEqual([{ t: 0, pitch: 69 }])
    next(frame(1, 440 * 2 ** (0.25 / 12)))
    expect(next(frame(2, 440, false, 0.5)).track).toHaveLength(2) // unclear: skipped, not the end
    let ended = null
    for (let i = 3; i < 40 && !ended; i++) ended = next(frame(i, null)).ended
    expect(ended?.map((p) => p.pitch.toFixed(2))).toEqual(['69.00', '69.25'])
    expect(next(frame(41, null)).track).toEqual([])
  })

  it('starts a new pick at an onset, handing back the one before', () => {
    const next = pickTracker()
    for (let i = 0; i < 5; i++) next(frame(i, 196, i === 0))
    const { ended, track } = next(frame(5, 220, true))
    expect(ended).toHaveLength(5)
    expect(track.map((p) => Math.round(p.pitch))).toEqual([57])
  })

  it('ends nothing while nothing was heard', () => {
    const next = pickTracker()
    for (let i = 0; i < 50; i++) expect(next(frame(i, null, i === 10)).ended).toBeNull()
  })
})
