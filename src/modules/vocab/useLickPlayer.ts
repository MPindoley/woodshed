import { useCallback, useEffect, useRef, useState } from 'react'
import { click, startClock } from '../../audio/clock'
import { onNote, useMic } from '../../audio/mic'
import { audio, pluck, scratch } from '../../audio/pluck'
import { music } from '../../ui/music'
import type { LickNote } from '../../theory/licks'
import { follow, FOLLOW_START, type Expect } from './plan'

export interface Run {
  /** Grid steps from start to end. */
  steps: number
  /** Seconds per grid step. */
  sec: number
  perBeat: number
  /** Notes to pluck, at their grid step. */
  notes?: readonly LickNote[]
  /** A click on every beat, the bar's first accented. */
  click?: boolean
  onEnd?: () => void
}

/**
 * The audio-clock time the last lick note any player scheduled falls silent, plus the trip out of the speaker and
 * back into the mic: until then the mic may be hearing the app, so `useFollow` takes nothing as Matt's.
 */
let quietUntil = 0

/**
 * Plays a run on our lookahead clock (the pluck synth and the click) and follows it: `step` is the grid step
 * sounding now (output latency allowed for), null when stopped. `play` returns the run's start on the audio clock.
 */
export function useLickPlayer() {
  const [step, setStep] = useState<number | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  useEffect(() => () => stopRef.current?.(), [])

  const play = (run: Run) => {
    stopRef.current?.()
    const { ctx, out } = audio()
    // A bus of the run's own, so stopping it cuts the notes still ringing.
    const bus = ctx.createGain()
    bus.connect(out)
    const t0 = ctx.currentTime + 0.1
    const bar = 4 * run.perBeat
    let next = 0
    const offClock = startClock((_, to) => {
      for (; next < run.steps && t0 + next * run.sec < to; next++) {
        const when = t0 + next * run.sec
        if (run.click && next % run.perBeat === 0) click(when, next % bar ? 'beat' : 'accent', 0.4)
        for (const n of run.notes ?? []) {
          if (n.at !== next) continue
          const vibrato = n.tech.includes('vibrato')
          const bend =
            n.bend || vibrato
              ? { semis: n.bend ?? 0, release: n.tech.includes('release'), vibrato }
              : undefined
          if (n.tech.includes('mute')) scratch(when)
          else pluck(n.midi, when, n.dur * run.sec, bend, bus)
          // A pluck rings 0.2 s past its length; a stopped run schedules no more, so its gate ends with its last note.
          quietUntil = Math.max(quietUntil, when + n.dur * run.sec + 0.2 + (ctx.outputLatency || 0) + 0.3)
        }
      }
    })
    let raf = 0
    let shown: number | null = null
    const end = () => {
      offClock()
      cancelAnimationFrame(raf)
      stopRef.current = null
      setStep(null)
    }
    const tick = () => {
      const s = Math.floor((ctx.currentTime - (ctx.outputLatency || 0) - t0) / run.sec)
      if (s >= run.steps) {
        end()
        return run.onEnd?.()
      }
      if (s >= 0 && s !== shown) setStep((shown = s))
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    stopRef.current = () => {
      end()
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.02)
    }
    return t0
  }
  const stop = useCallback(() => stopRef.current?.(), [])
  return { step, playing: step !== null, play, stop }
}

/**
 * While the mic is on, follows the lick's notes in order (`follow`), from scratch whenever `round` changes; `accept`
 * picks the heard notes that count by their audio-clock time, and nothing counts while a lick still sounds from the
 * app. `onPass` fires once per round.
 */
export function useFollow(
  expected: readonly Expect[],
  round: string,
  onPass: () => void,
  accept: (t: number) => boolean = () => true,
) {
  const listening = useMic((m) => m.status === 'on')
  const [state, setState] = useState({ round: '', f: FOLLOW_START })
  const latest = useRef({ expected, onPass, accept })
  useEffect(() => {
    latest.current = { expected, onPass, accept }
  })
  useEffect(() => {
    if (!listening || !latest.current.expected.length) return
    let f = FOLLOW_START
    return onNote((n) => {
      const { expected: exp, accept: ok, onPass: pass } = latest.current
      if (f.at >= exp.length || n.t <= quietUntil || !ok(n.t)) return
      f = follow(f, n, exp)
      setState({ round, f })
      if (f.at >= exp.length) pass()
    })
  }, [listening, round])
  const f = state.round === round ? state.f : FOLLOW_START
  return { listening, ...f, message: music(f.message), pass: expected.length > 0 && f.at >= expected.length }
}
