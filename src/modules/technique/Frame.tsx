import type { ReactNode } from 'react'
import { Fretboard, type FretboardProps } from '../../fretboard/Fretboard'
import type { TechniqueId } from '../../practice/vocab'
import { Actions, Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Icon } from '../../ui/icons'
import { MicOff } from '../../ui/MicOff'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { Status } from '../../ui/Verdict'
import { TECH } from './drills'
import type { Grade, Take } from './useGrade'

/** What every drill gets: which one, the key its notes are in, and (in Today) what to do once it is graded. */
export interface DrillProps {
  id: TechniqueId
  tonic: string
  onDone?: (ok: boolean) => void
  /** The page's drill picker, above the drill. */
  nav?: ReactNode
}

/**
 * A drill's page: what to play and what passes, the check (a meter, a plot, the notes heard), the verdict and the
 * grade buttons, then how to play it and the drill's settings folded; the neck below shows where.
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
  return (
    <Page title={`Technique: ${d.title}`} board={<Fretboard {...props.board} />}>
      {drill.nav}
      <section aria-label={d.title} className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-2xl font-extrabold">{music(props.heading)}</h2>
            <span className="text-base text-muted">in {music(drill.tonic)}, the week&rsquo;s key</span>
          </div>
          <p className="max-w-3xl text-lg">{d.goal}</p>
        </div>
        {props.check}
        <Status className="min-h-7">{props.status}</Status>
        <Actions>
          {take?.running ? (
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
        <p className="max-w-3xl border-t border-line pt-3 text-base">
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
