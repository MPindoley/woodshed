import type { ReactNode } from 'react'
import type { Listen } from '../../ui/useListen'
import type { Drill } from './useDrill'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

/** The prompt, the answer once shown, what the mic heard, the grading buttons and the scores. */
export function DrillCard(props: {
  prompt: ReactNode
  answer: ReactNode
  drill: Drill
  listen?: Listen
  /** What to do, while the answer is hidden and the mic is on. */
  playHint?: string
}) {
  const { prompt, answer, drill, listen, playHint = 'Play it: the notes one at a time, or strum.' } = props
  const { revealed, micPass, score, week, reveal, mark } = drill
  const mic = listen?.listening
  return (
    <section aria-label="Drill" className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5">
      <p className="text-3xl font-semibold" aria-live="polite">
        {prompt}
      </p>
      <p className="min-h-7 text-lg text-muted" aria-live="polite">
        {revealed ? answer : mic ? playHint : 'Find it on your guitar, then show the answer.'}
      </p>
      {mic && (
        <p className="min-h-7 text-lg" aria-live="polite">
          {micPass && <span aria-hidden>✓ </span>}
          {listen.message || 'Listening…'}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={reveal}>
          {revealed ? 'Next (Space)' : 'Show answer (Space or ←)'}
        </button>
        <button type="button" className={button} onClick={() => mark(true)}>
          Got it (→)
        </button>
        <button type="button" className={button} onClick={() => mark(false)}>
          Missed{revealed ? ' (←)' : ''}
        </button>
        <span className="ml-auto text-lg tabular-nums">
          {score.right} right · {score.missed} missed
          {week && week.total > 0 && (
            <span className="text-muted">
              {' '}
              · last 7 days: {week.right} of {week.total}
            </span>
          )}
        </span>
      </div>
    </section>
  )
}
