import { useEffect, useRef } from 'react'
import { voiceTracker, type SungState } from '../../audio/dsp/sung'
import { onFrame, onNote, onOnset, useMic } from '../../audio/mic'

/**
 * Input level over the next `ms` (0 with the mic off): what an answer must rise above. The mean by default (a
 * steady drone); given `quantile`, that low share of the hops instead, so notes played meanwhile don't raise it.
 */
export function measureFloor(ms = 300, quantile?: number): Promise<number> {
  if (useMic.getState().status !== 'on') return Promise.resolve(0)
  return new Promise((resolve) => {
    const levels: number[] = []
    let t0: number | null = null
    const off = onFrame((f) => {
      t0 ??= f.t
      levels.push(f.rms)
      if (f.t - t0 >= ms / 1000) {
        off()
        const sorted = levels.sort((a, b) => a - b)
        resolve(
          quantile === undefined
            ? levels.reduce((s, x) => s + x, 0) / levels.length
            : sorted[Math.floor(quantile * (sorted.length - 1))]!,
        )
      }
    })
  })
}

/** 8 dB above the floor, so the drone and the room never count as an answer. */
export const gateAbove = (floor: number) => floor * 2.5

export interface Gate {
  /** Input level a note must reach. */
  level: number
  /** Audio-clock time before which nothing counts (the app's own prompt is still sounding). */
  quiet: number
}

export interface EarHandlers {
  /** The held sung note, every voiced frame once it counts (`new` on the first). */
  onSung?: (s: SungState) => void
  /** A picked note, timed at its pick attack. */
  onPlayed?: (n: { midi: number; cents: number; t: number }) => void
  /** Every analysis hop's time. */
  onTick?: (t: number) => void
}

/** Sung and played notes from the mic, through the gate. Returns a function that stops listening. */
export function listenEar(gate: () => Gate, handlers: () => EarHandlers) {
  const track = voiceTracker()
  let rms = 0
  let onset = -Infinity
  const offFrame = onFrame((f) => {
    rms = f.rms
    handlers().onTick?.(f.t)
    const g = gate()
    if (f.t < g.quiet) return
    const s = track(f, g.level)
    if (s) handlers().onSung?.(s)
  })
  const offOnset = onOnset((t) => (onset = t))
  // Frame handlers run before note handlers, so `rms` is the level of the hop that confirmed the note.
  const offNote = onNote((n) => {
    const g = gate()
    if (n.t < g.quiet || rms < g.level) return
    handlers().onPlayed?.({ midi: n.midi, cents: n.cents, t: n.t - onset < 0.08 ? onset : n.t })
  })
  return () => {
    offFrame()
    offOnset()
    offNote()
  }
}

/** `listenEar` while `on` (and the mic is on); the latest gate and handlers are read on every hop. */
export function useEarListen(on: boolean, gate: Gate, handlers: EarHandlers) {
  const mic = useMic((m) => m.status === 'on')
  const ref = useRef({ gate, handlers })
  useEffect(() => {
    ref.current = { gate, handlers }
  })
  useEffect(() => {
    if (!on || !mic) return
    return listenEar(
      () => ref.current.gate,
      () => ref.current.handlers,
    )
  }, [on, mic])
}

/** Semitones from a target pitch class to a heard pitch, folded to −6…+6 (any octave). */
export const pcDistance = (heard: number, target: number) => ((((heard - target) % 12) + 18) % 12) - 6
