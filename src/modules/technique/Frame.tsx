import type { ReactNode } from 'react'
import { Fretboard, type FretboardProps } from '../../fretboard/Fretboard'
import type { TechniqueId } from '../../practice/vocab'
import { TUNINGS } from '../../theory/fretboard'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Icon } from '../../ui/icons'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { StandardTuning } from '../../ui/StandardTuning'
import { Status } from '../../ui/Verdict'
import { useRunning } from '../today/running'
import { TECH } from './drills'
import type { Grade, Take } from './useGrade'

/** What every drill gets: which one, the key its notes are in, and (in Today) what to do once it is graded. */
export interface DrillProps {
  id: TechniqueId
  tonic: string
  onDone?: (ok: boolean) => void
  /** The page's drill picker, above the drill. */
  nav?: ReactNode
  /** Without the goal in words (a check: on a phone the mic's verdict needs its room above the neck). */
  brief?: boolean
}

/**
 * A drill's page: what to play and what passes, the check (a meter, a plot, the notes heard), the verdict and the
 * grade buttons (on a phone the verdict and the buttons come before the check), then how to play it and the drill's
 * settings folded; the neck below shows where.
 */
export function Frame(props: {
  drill: DrillProps
  grade: Grade
  take?: Take
  /** What to play now, e.g. "Bend up a whole step" (also the saved attempt's item). */
  heading: string
  /** The target or tempo, folded below the drill; `summary` names the current value. */
  settings?: { label: string; summary: string; body: ReactNode }
  check: ReactNode
  status: ReactNode
  board: FretboardProps
  /** What the mic adds here, while it is off. */
  mic: string
}) {
  const { drill, grade, take } = props
  const d = TECH[drill.id]
  // In a session the pedal bar has the buttons already, and on a phone the meter needs their room.
  const inSession = useRunning((s) => s.running)
  return (
    <Page title={`Technique: ${d.title}`} board={<Fretboard {...props.board} tuning={TUNINGS.standard} />}>
      {drill.nav}
      <StandardTuning />
      <section aria-label={d.title} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          {/* Lines balanced, and a finger pattern (p i m a m i) never split between them. */}
          <h2 className="text-display font-extrabold text-balance">
            {music(props.heading).replace(/\b(\w) (?=\w\b)/g, '$1\u00a0')}
          </h2>
          <p className="text-lg text-muted">in {music(drill.tonic)}, the week&rsquo;s key</p>
          {!drill.brief && <p className="max-w-3xl text-lg">{d.goal}</p>}
        </div>
        {/* On a phone the check goes below the actions, so the status and the pedal's buttons sit above the neck. */}
        <div className="phone:order-1">{props.check}</div>
        <Status className="min-h-7">{props.status}</Status>
        <Actions>
          {inSession ? null : take?.running ? (
            <Button
              variant="primary"
              size="lg"
              kbd="ArrowRight"
              className="phone:col-start-2"
              onClick={take.toggle}
            >
              Stop
            </Button>
          ) : take && !take.stopped ? (
            <>
              <Button size="lg" kbd="ArrowLeft" onClick={grade.hear}>
                Hear it
              </Button>
              <Button variant="primary" size="lg" kbd="ArrowRight" onClick={take.toggle}>
                Start
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" kbd="ArrowLeft" onClick={take ? () => grade.mark(false) : grade.left}>
                {take || grade.heard ? 'Missed' : 'Hear it'}
              </Button>
              <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => grade.mark(true)}>
                Got it
              </Button>
            </>
          )}
          {(grade.heard || take?.stopped) && (
            <Button variant="ghost" icon={<Icon name="volume" />} onClick={grade.hear}>
              Hear it again
            </Button>
          )}
        </Actions>
        {grade.last && (
          <p className="text-base text-muted">
            Last try: {grade.last.ok ? (grade.last.mic ? 'got it, heard by the mic' : 'got it') : 'missed'}.
          </p>
        )}
        <p className="border-t border-line pt-3 text-base phone:order-1">
          <span className="font-extrabold">How: </span>
          {d.how}
        </p>
      </section>
      {props.settings && (
        <Disclosure label={props.settings.label} summary={props.settings.summary}>
          {props.settings.body}
        </Disclosure>
      )}
      <MicOff>{props.mic}</MicOff>
    </Page>
  )
}
