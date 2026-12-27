import { useEffect, useMemo, useState } from 'react'
import { attemptsBetween, db, type Attempt } from '../../data/db'
import { STAGES, stageOf, type StageId } from '../../practice/curriculum'
import { mastery } from '../../practice/progress'
import { suggestStage } from '../../practice/reentry'
import { Button } from '../../ui/Button'
import { Panel, Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { SkillMap } from '../progress/SkillMap'

/**
 * The re-entry check's end: what it heard, or what was answered when the mic was off (a skill map of the check's own
 * attempts), and the stage it suggests, which Matt can change. → starts at the chosen stage (it becomes the stage and
 * the placed one, also on the check's session row); ← keeps the current stage.
 */
export function CheckResult({ id, started, onDone }: { id?: number; started: number; onDone: () => void }) {
  const stage = useSettings((s) => s.stage)
  const set = useSettings((s) => s.set)
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  const [pick, setPick] = useState<StageId | null>(null)
  useEffect(() => {
    let live = true
    attemptsBetween(started, Infinity)
      .then((a) => live && setAttempts(a.filter((x) => x.session === id)))
      .catch(() => live && setAttempts([])) // no IndexedDB: nothing was kept, so stage 2
    return () => void (live = false)
  }, [id, started])
  const suggested = attempts && suggestStage(attempts)
  const map = useMemo(() => attempts && mastery(attempts, Infinity), [attempts])
  const chosen = pick ?? suggested ?? 2
  /** With the mic off (or never sure), every answer is the player's own. */
  const heard = attempts?.some((a) => a.source === 'mic')

  const startAt = () => {
    set({ stage: chosen, placed: chosen })
    if (id !== undefined)
      db.sessions.update(id, { placed: chosen }).catch((e) => console.warn('Could not save the stage', e))
    onDone()
  }
  useKeys(attempts ? { ArrowRight: startAt, ArrowLeft: onDone } : {})
  if (!attempts || !map || !suggested) return null

  return (
    <Page title="Check result">
      <section aria-label="The stage to start from" className="flex flex-col items-start gap-5">
        <div className="flex flex-col gap-2">
          <p className="max-w-3xl text-3xl leading-tight font-extrabold text-balance md:text-4xl">
            The check suggests stage {suggested}, {stageOf(suggested).name}.
          </p>
          <p className="max-w-2xl text-lg text-muted">
            {attempts.length
              ? 'It looks at finding notes (80% right, a median under 3 s with the mic on), triads, the pentatonic box and the drone degrees (80% right each). It never suggests above stage 4: capstones open the rest.'
              : 'Nothing was saved in the check, so it starts at stage 2.'}
          </p>
        </div>
        <Segmented
          label="Start at stage"
          value={chosen}
          options={STAGES.map((s) => [s.id, String(s.id)] as const)}
          onChange={setPick}
        />
        {chosen !== suggested && (
          <p className="text-lg">
            <span className="font-extrabold">Stage {chosen}</span> · {stageOf(chosen).name}
          </p>
        )}
        {/* Stacked full width on a phone, so the primary stays on one line. */}
        <div className="flex flex-wrap items-center gap-2 phone:flex-col phone:items-stretch phone:self-stretch">
          <Button size="lg" kbd="ArrowLeft" onClick={onDone}>
            {stage === chosen ? 'Back to Today' : stage ? `Keep stage ${stage}` : 'Not now'}
          </Button>
          <Button variant="primary" size="lg" kbd="ArrowRight" onClick={startAt}>
            Start at stage {chosen}
          </Button>
        </div>
      </section>
      <Panel title={heard ? 'What the check heard' : 'What you answered'}>
        <SkillMap mastery={map} compact raw />
        <p className="text-base text-muted">
          {attempts.length} {attempts.length === 1 ? 'answer' : 'answers'} saved in the check. An area with
          nothing saved shows a dash.
        </p>
      </Panel>
    </Page>
  )
}
