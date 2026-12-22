import { useState } from 'react'
import { LICK_STEPS, type LickStep, type TechniqueId } from '../../practice/vocab'
import type { Lick } from '../../theory/licks'
import { Page } from '../../ui/Page'
import { Verdict } from '../../ui/Verdict'
import { TechniqueDrill } from '../technique/TechniqueDrill'
import { LickSteps } from '../vocab/LickSteps'

/** Minutes of technique that open the Vocabulary block. */
export const TECHNIQUE_MINUTES = 2

/**
 * Today's Vocabulary block: its first minutes on a technique (`technique`, null once they are up), then the lick of
 * the day at its next step, moving on to the following step as each passes. Once step 3 passes the lick is learned,
 * and the keys come round again for the rest of the block.
 */
export function LickBlock(props: {
  lick: Lick
  step: LickStep
  tonic: string
  technique: TechniqueId | null
}) {
  const { lick, tonic, technique } = props
  const [step, setStep] = useState(props.step)
  const [learned, setLearned] = useState(0)
  if (technique)
    return (
      <TechniqueDrill
        id={technique}
        nav={
          <p className="text-lg text-muted">
            Technique first, {TECHNIQUE_MINUTES} minutes, then &ldquo;{lick.title}&rdquo;.
          </p>
        }
      />
    )
  const next = () =>
    step === 'keys' ? setLearned((n) => n + 1) : setStep(LICK_STEPS[LICK_STEPS.indexOf(step) + 1]!)
  return (
    <LickSteps
      key={learned}
      lick={lick}
      step={step}
      tonic={tonic}
      onDone={next}
      frame={(content, board) => (
        <Page title={`Lick of the day: ${lick.title}`} board={board}>
          {learned > 0 && (
            <Verdict
              kind="pass"
              title="Learned"
              detail="Steps 1–3 passed: it joins your review cards. The keys again while the time runs."
            />
          )}
          {content}
        </Page>
      )}
    />
  )
}
