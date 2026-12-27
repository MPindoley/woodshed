import { beforeEach, describe, expect, it, vi } from 'vitest'
import { chartOf } from '../practice/take.fixture'
import { playEvent } from './band'
import { startBacking, type BackingConfig } from './player'
import { STYLES } from './styles'

vi.mock('./band', () => ({ bandBus: () => ({}), playEvent: vi.fn() }))
vi.mock('./pluck', () => ({ audio: () => ({ ctx: { currentTime: 0 } }) }))
// One look ahead over the whole test: 14 bars of 2 s.
vi.mock('./clock', () => ({ startClock: (cb: (from: number, to: number) => void) => (cb(0, 28), () => {}) }))

const cfg = (patch: Partial<BackingConfig> = {}): BackingConfig => ({
  bars: chartOf('17 47 17 17 47 47 17 17 57 47 17 57', 'A'),
  style: STYLES.shuffle,
  bpm: 120,
  mute: { drums: false, bass: false, keys: false },
  ...patch,
})
/** The two-second bars that sounded, counted from the bar that starts at `t0`. */
const sounding = (t0: number) => [
  ...new Set(vi.mocked(playEvent).mock.calls.map(([, when]) => Math.floor((when - t0) / 2 + 1e-6))),
]

describe('startBacking', () => {
  beforeEach(() => vi.mocked(playEvent).mockClear())

  it('counts in for a bar, then plays every bar', () => {
    const run = startBacking(() => cfg())
    expect(run.bars.map((b) => b.index)).toEqual([-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    expect(sounding(0.1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13])
  })

  it('sits out the silent bars of the chart and keeps their time', () => {
    const run = startBacking(() => cfg({ silent: [4, 5, 6, 7] }))
    expect(sounding(0.1)).toEqual([0, 1, 2, 3, 4, 9, 10, 11, 12, 13]) // the count-in, bars 1–4, 9–12 and 1 again
    expect(run.bars.find((b) => b.index === 8)!.time).toBeCloseTo(18.1)
  })

  it('sits them out in a take played back from its first bar too', () => {
    startBacking(() => cfg({ silent: [4, 5, 6, 7] }), { index: 0, time: 0 })
    expect(sounding(0)).toEqual([0, 1, 2, 3, 8, 9, 10, 11, 12, 13])
  })
})
