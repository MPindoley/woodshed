import type { ReactNode } from 'react'
import { Actions, Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import type { Listen } from '../../ui/useListen'
import { Status, Verdict } from '../../ui/Verdict'
import type { Drill } from './useDrill'

/**
 * One drill item in three plain states: hidden (the prompt, an empty neck, ← Show answer / → Got it), revealed
 * (the answer, ← Missed / → Got it) and graded (how the last item went, above the next prompt). The mic can pass
 * an item, never fail it.
 */
export function DrillCard(props: {
  prompt: ReactNode
  /** A quieter line under the prompt: the inversion and strings, the key. */
  detail?: ReactNode
  answer: ReactNode
  drill: Drill
  listen?: Listen
  /** What to do, while the answer is hidden and the mic is on. */
  playHint?: string
  /** What to do without the mic. */
  hint?: string
  /** Right and missed so far. Off on a review card: each card is a new drill, so it would always read 0. */
  tally?: boolean
}) {
  const {
    prompt,
    detail,
    answer,
    drill,
    listen,
    playHint = 'Play it: the notes one at a time, or strum.',
    hint = 'Find it on your guitar, then show the answer.',
    tally = true,
  } = props
  const { revealed, micPass, score, week, last, reveal, mark } = drill
  const mic = listen?.listening
  const heard = listen?.message
  return (
    <section aria-label="Drill" className="flex flex-col gap-4">
      {/* Its line is kept free before the first grade, so the buttons don't drop when it comes. */}
      <div className={tally ? 'min-h-6' : 'contents'}>
        <Status>
          {last && (
            <Verdict
              kind={last.ok ? 'pass' : 'miss'}
              title={last.ok ? (last.mic ? 'Heard it' : 'Got it') : 'Missed'}
              detail={music(last.item)}
              oneLine
            />
          )}
        </Status>
      </div>
      <div aria-live="polite">
        <p className="text-display font-extrabold text-balance">{prompt}</p>
        {detail && <p className="mt-2 text-xl">{detail}</p>}
      </div>
      {/* The buttons stay put; the answer appears under them. */}
      <Actions>
        {revealed ? (
          <Button size="lg" kbd="ArrowLeft" onClick={() => mark(false)}>
            Missed
          </Button>
        ) : (
          <Button size="lg" kbd="ArrowLeft" onClick={reveal}>
            Show answer
          </Button>
        )}
        <Button size="lg" variant="primary" kbd="ArrowRight" onClick={() => mark(true)}>
          Got it
        </Button>
      </Actions>
      <div
        className="flex min-h-16 flex-col justify-center gap-1.5 border-y border-line py-3"
        aria-live="polite"
      >
        {revealed ? (
          <>
            {micPass && <Verdict kind="pass" title={heard || 'Heard it'} />}
            <p className="text-xl">
              <span className="font-extrabold">Answer:</span> {answer}
            </p>
          </>
        ) : (
          <>
            <p className="text-lg text-muted">{mic ? playHint : hint}</p>
            {mic &&
              (heard ? (
                <Verdict kind={heard.startsWith('Not sure') ? 'unsure' : 'info'} title={heard} />
              ) : (
                <p className="flex items-center gap-2 text-base text-muted">
                  <Icon name="mic" size={18} />
                  Listening…
                </p>
              ))}
          </>
        )}
      </div>
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-base tabular-nums empty:hidden">
        {tally && (
          <>
            <span>
              <span className="text-2xl font-extrabold">{score.right}</span> right
            </span>
            <span>
              <span className="text-2xl font-extrabold">{score.missed}</span> missed
            </span>
          </>
        )}
        {week && week.total > 0 && (
          <span className="text-muted">
            Last 7 days: {week.right} of {week.total}
          </span>
        )}
      </p>
      {listen && <MicOff>With the mic on, playing the answer passes it for you.</MicOff>}
    </section>
  )
}
