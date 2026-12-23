import { useState } from 'react'
import { audio } from '../../audio/pluck'
import { persistStorage, saveAttempt, type Attempt } from '../../data/db'
import { localDate } from '../../practice/calendar'
import { stageKey } from '../../practice/curriculum'
import { techExercise, type TechniqueId } from '../../practice/vocab'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { usePedal } from '../today/running'

export type Heard = Pick<Attempt, 'cents' | 'ms' | 'bpm'>

/** A demo from the speaker reaches the mic a round trip later, and a note takes a few hops to be confirmed. */
const ECHO_SEC = 0.3

/** A take against the click: → starts it and stops it; once stopped it waits for the grade. */
export interface Take {
  running: boolean
  /** Stopped after running: → Got it, ← Missed. */
  stopped: boolean
  toggle: () => void
}

/**
 * One try at a technique drill, saved as one `tech-<id>` attempt when graded. The mic can pass it (`pass`), never
 * fail it. Pedal: → Got it; ← first plays the demo, a second ← is Missed. With a `take` (the click drills) → starts
 * and stops it first, as in the Soloing Gym. A grade or a demo starts a new `turn`; the mic hears only what starts
 * after `since` (the audio-clock time it began, or the demo's end), so neither the demo through the speaker nor a
 * note still ringing from the last try can pass it.
 */
export function useGrade(
  id: TechniqueId,
  item: string,
  /** Plays the demo; returns the audio-clock time it ends. */
  demo: () => number,
  onDone?: (ok: boolean) => void,
  take?: Take,
) {
  const [micPass, setMicPass] = useState<Heard | null>(null)
  const [heard, setHeard] = useState(false)
  const [turn, setTurn] = useState(0)
  const [since, setSince] = useState(0)
  const [last, setLast] = useState<{ ok: boolean; mic: boolean } | null>(null)

  const mark = (ok: boolean) => {
    const mic = ok && micPass
    saveAttempt({
      exercise: techExercise(id),
      item,
      result: ok ? 'pass' : 'miss',
      source: mic ? 'mic' : 'self',
      ...(mic && micPass),
    }).catch((e) => console.warn('Could not save the attempt', e))
    void persistStorage().catch(() => {})
    setLast({ ok, mic: !!mic })
    setMicPass(null)
    setHeard(false)
    setTurn((t) => t + 1)
    setSince(audio().ctx.currentTime)
    onDone?.(ok)
  }
  const hear = () => {
    setHeard(true)
    setTurn((t) => t + 1)
    setSince(demo() + ECHO_SEC)
  }
  const left = () => (heard ? mark(false) : hear())
  const pass = (h: Heard = {}) => setMicPass((p) => p ?? h)

  const grading = !take || take.stopped
  const keys: Record<string, () => void> = take?.running
    ? { ' ': take.toggle, ArrowRight: take.toggle }
    : grading
      ? { ' ': hear, ArrowRight: () => mark(true), ArrowLeft: take ? () => mark(false) : left }
      : { ' ': take.toggle, ArrowRight: take.toggle, ArrowLeft: hear }
  useKeys(keys)
  usePedal(
    take?.running ? undefined : grading && (take || heard) ? 'Missed' : 'Hear it',
    take?.running ? 'Stop' : grading ? 'Got it' : 'Start',
  )
  return { micPass, pass, heard, hear, mark, left, turn, since, last, grading }
}

export type Grade = ReturnType<typeof useGrade>

/** The week's key at the stage Today follows: the drills put their notes in it. */
export function useWeekKey() {
  const stage = useSettings((s) => s.stage)
  const [today] = useState(() => localDate(Date.now()))
  return stageKey(stage ?? 2, today)
}
