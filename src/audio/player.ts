import type { RealizedChord } from '../theory/numbers'
import { arrangeBar, type Part } from './backing'
import { bandBus, playEvent } from './band'
import { startClock } from './clock'
import { audio } from './pluck'
import type { Style } from './styles'

export type Mix = 'drums' | 'bass' | 'keys'

export interface BackingConfig {
  /** The chart, one entry per bar (a split bar holds several chords). */
  bars: RealizedChord[][]
  style: Style
  bpm: number
  mute: Record<Mix, boolean>
  /** Chart bars, from 0, the whole band sits out while its time runs on. A list, as a saved take keeps its band. */
  silent?: readonly number[]
  /**
   * Called as each bar is scheduled, count-in included, to add sounds of its own on the same clock; sent to `bus`, they
   * stop with the band.
   */
  onBar?: (bar: ScheduledBar, beat: number, bus: AudioNode) => void
}

export interface ScheduledBar {
  /** -1 is the count-in; 0, 1, 2… count every bar played, so the chart bar is `index % bars.length`. */
  index: number
  /** Audio-clock time the bar starts. */
  time: number
  /** Bar length in seconds. */
  length: number
}

export interface RunningBacking {
  /** Recent and scheduled bars, oldest first. */
  bars: ScheduledBar[]
  stop: () => void
}

const mixOf = (part: Part): Mix => (part === 'bass' || part === 'keys' ? part : 'drums')

/**
 * Loop a chart over a style, one bar at a time on the lookahead clock. `get()` is read at every bar, so a new key,
 * chart, style, tempo or mute lands on the next bar. Starts with a one-bar count-in on the rim, or, given `from`,
 * straight in at that bar and time (to play a take back).
 */
export function startBacking(
  get: () => BackingConfig,
  from?: { index: number; time: number },
): RunningBacking {
  const { ctx } = audio()
  const bus = bandBus()
  const bars: ScheduledBar[] = []
  let next = from?.time ?? ctx.currentTime + 0.1
  let index = from?.index ?? -1
  let voicing: number[] = []
  const stopClock = startClock((_from, to) => {
    while (next < to) {
      const cfg = get()
      const beat = 60 / cfg.bpm
      if (index < 0) {
        for (let b = 0; b < cfg.style.beats; b++)
          playEvent({ part: 'rim', at: b, dur: 0, vel: b ? 0.6 : 1 }, next + b * beat, beat, bus, 'ep')
      } else if (cfg.bars.length) {
        const at = index % cfg.bars.length
        const bar = cfg.bars[at]!
        const following = cfg.bars[(index + 1) % cfg.bars.length]![0]!
        const arranged = arrangeBar(cfg.style, bar, following, voicing)
        voicing = arranged.voicing
        for (const e of cfg.silent?.includes(at) ? [] : arranged.events)
          if (!cfg.mute[mixOf(e.part)]) playEvent(e, next + e.at * beat, beat, bus, cfg.style.keys.sound)
      }
      const length = cfg.style.beats * beat
      bars.push({ index, time: next, length })
      cfg.onBar?.(bars.at(-1)!, beat, bus)
      if (bars.length > 64) bars.splice(0, 32)
      next += length
      index++
    }
  })
  return {
    bars,
    stop: () => {
      stopClock()
      // Bars already handed to the audio clock would still sound: fade the bus and let it go.
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
      setTimeout(() => bus.disconnect(), 300) // cleanup after the fade, not sound timing
    },
  }
}
