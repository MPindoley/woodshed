import { useRef, type ComponentProps } from 'react'
import { useMic } from '../../audio/mic'
import { saveAttempt } from '../../data/db'
import { saveTake, starTake } from '../../data/recordings'
import { music } from '../../ui/music'
import type { TakeNote } from '../solo/SoloDrill'
import { TimedSteps } from './TimedSteps'

const warn = (e: unknown) => console.warn('Could not save', e)
const ASK = { about: 'card', question: 'How did it go?', left: 'Not yet', right: 'Got it' } as const

/** A capstone's or a check's task in one sentence, and what a mic pass needs, above its run. */
export function Brief(props: {
  label: string
  title: string
  task: string
  mic: string
  /** With the mic off it can be graded by hand. */
  unrecorded?: boolean
}) {
  const micOn = useMic((m) => m.status === 'on')
  return (
    <section aria-label={props.label} className="flex flex-col gap-1">
      <h2 className="text-xl font-extrabold">
        {props.label} · {props.title}
      </h2>
      <p className="text-lg">{music(props.task)}</p>
      <p className="text-base text-muted">Mic: {music(props.mic)}</p>
      {!micOn && (
        <p className="text-base font-semibold">
          {props.unrecorded
            ? 'The mic is off: you grade it yourself, with nothing to listen back to.'
            : 'Turn the mic on before you start: a pass or your own grade needs the recording.'}
        </p>
      )}
    </section>
  )
}

/**
 * A timed run that is graded and saved (capstone 2, the course's chord units): each recorded run as a take, its grade as
 * one attempt. `onTake` reports a run as it ends, with `grade` while it still needs one, for Today's time-up card.
 */
export function GradedSteps({
  exercise,
  item,
  star,
  onTake,
  ...run
}: Omit<ComponentProps<typeof TimedSteps>, 'onDone' | 'onGrade' | 'onStart'> & {
  exercise: string
  item: string
  /** A passing run's take is starred, so pruning never drops it. */
  star?: boolean
  onTake?: (t: TakeNote) => void
}) {
  /** The last run: its tempo (the ladder may have moved since) and its saved take. */
  const last = useRef<{ summary: string; bpm: number; saved?: Promise<number | undefined> } | null>(null)
  const save = (ok: boolean, source: 'mic' | 'self') => {
    const { summary, bpm, saved } = last.current!
    onTake?.({ summary })
    if (ok && star) void saved?.then((id) => void (id !== undefined && starTake(id, true).catch(warn)))
    saveAttempt({ exercise, item, result: ok ? 'pass' : 'miss', source, bpm }).catch(warn)
  }
  return (
    <TimedSteps
      {...run}
      onDone={({ heard, take }) => {
        const n = heard.filter(Boolean).length
        const summary = take
          ? `Heard ${n} of ${heard.length} bars at ${run.bpm} bpm.`
          : 'Not recorded: the mic was off.'
        last.current = { summary, bpm: run.bpm }
        if (!take)
          return onTake?.({ summary, ...(run.unrecorded && { ask: ASK, grade: (ok) => save(ok, 'self') }) })
        // No band to save: the journal plays it as the audio alone.
        const saved = saveTake({
          exercise,
          summary,
          audio: take.audio,
          take: { latency: take.latency, heard },
        }).catch((e: unknown) => {
          warn(e)
          return undefined
        })
        last.current.saved = saved
        if (n < heard.length) onTake?.({ summary, ask: ASK, grade: (ok) => save(ok, 'self'), saved })
      }}
      onGrade={save}
      // The last run, now never graded: the time-up card shows it without a grade to give.
      onStart={() => {
        if (last.current) onTake?.({ summary: last.current.summary })
      }}
    />
  )
}
