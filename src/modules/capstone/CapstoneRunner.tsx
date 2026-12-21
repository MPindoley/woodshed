// placeholder: replaced by the capstone agent's runner at merge
import type { ReactNode } from 'react'
import { saveAttempt } from '../../data/db'
import { stageOf, type StageId } from '../../practice/curriculum'
import { Actions, Button } from '../../ui/Button'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import type { TakeNote } from '../solo/SoloDrill'
import { usePedal } from '../today/running'

export function CapstoneRunner(props: {
  stage: StageId
  header?: ReactNode
  /** Today's Application block: each take as it ends, with `grade` when it still needs one (as TodaySolo). */
  onTake?: (t: TakeNote) => void
  /** Start on mount (Today). */
  auto?: boolean
}) {
  const c = stageOf(props.stage).capstone
  const grade = (ok: boolean) =>
    void saveAttempt({ exercise: c.exercise, item: c.title, result: ok ? 'pass' : 'miss', source: 'self' })
  useKeys({ ArrowRight: () => grade(true), ArrowLeft: () => grade(false) })
  usePedal('Not yet', 'Got it')
  return (
    <Page title="Capstone">
      {props.header}
      <p className="text-display font-extrabold">{c.title}</p>
      <p className="text-lg">{c.task}</p>
      <p className="text-base text-muted">Mic pass: {c.mic}</p>
      <Actions>
        <Button size="lg" kbd="ArrowLeft" onClick={() => grade(false)}>
          Not yet
        </Button>
        <Button variant="primary" size="lg" kbd="ArrowRight" onClick={() => grade(true)}>
          Got it
        </Button>
      </Actions>
    </Page>
  )
}
