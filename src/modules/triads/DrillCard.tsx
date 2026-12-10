import type { ReactNode } from 'react'
import type { Drill } from './useDrill'

const button = 'rounded-md border border-line px-4 py-2 text-base hover:border-muted'

/** The prompt, the answer once shown, the grading buttons and the session score. */
export function DrillCard({ prompt, answer, drill }: { prompt: ReactNode; answer: ReactNode; drill: Drill }) {
  const { revealed, score, reveal, mark } = drill
  return (
    <section aria-label="Drill" className="flex flex-col gap-4 rounded-xl border border-line bg-panel p-5">
      <p className="text-3xl font-semibold" aria-live="polite">
        {prompt}
      </p>
      <p className="min-h-7 text-lg text-muted" aria-live="polite">
        {revealed ? answer : 'Find it on your guitar, then show the answer.'}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={reveal}>
          {revealed ? 'Next (Space)' : 'Show answer (Space)'}
        </button>
        <button type="button" className={button} onClick={() => mark(true)}>
          Got it (→)
        </button>
        <button type="button" className={button} onClick={() => mark(false)}>
          Missed (←)
        </button>
        <span className="ml-auto text-lg tabular-nums">
          {score.right} right · {score.missed} missed
        </span>
      </div>
    </section>
  )
}
