import { useEffect, useMemo, useState } from 'react'
import { attemptsBetween, db, type Attempt } from '../../data/db'
import { LEVELS, levelOf, type LevelId } from '../../practice/curriculum'
import { mastery } from '../../practice/progress'
import { suggestLevel } from '../../practice/reentry'
import { Button } from '../../ui/Button'
import { Panel, Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { SkillMap } from '../progress/SkillMap'

/**
 * The re-entry check's end: what it heard, or what was answered when the mic was off (a skill map of the check's own
 * attempts), and the level it suggests, which Matt can change. → starts at the chosen level (it becomes the level and
 * the placed one, also on the check's session row); ← keeps the current level.
 */
export function CheckResult({ id, started, onDone }: { id?: number; started: number; onDone: () => void }) {
  const level = useSettings((s) => s.level)
  const set = useSettings((s) => s.set)
  const [attempts, setAttempts] = useState<Attempt[] | null>(null)
  const [pick, setPick] = useState<LevelId | null>(null)
  useEffect(() => {
    let live = true
    attemptsBetween(started, Infinity)
      .then((a) => live && setAttempts(a.filter((x) => x.session === id)))
      .catch(() => live && setAttempts([])) // no IndexedDB: nothing was kept, so level 1
    return () => void (live = false)
  }, [id, started])
  const suggested = attempts && suggestLevel(attempts)
  const map = useMemo(() => attempts && mastery(attempts, Infinity), [attempts])
  const chosen = pick ?? suggested ?? 1
  /** With the mic off (or never sure), every answer is the player's own. */
  const heard = attempts?.some((a) => a.source === 'mic')

  const startAt = () => {
    set({ level: chosen, placed: chosen })
    if (id !== undefined)
      db.sessions.update(id, { placed: chosen }).catch((e) => console.warn('Could not save the level', e))
    onDone()
  }
  useKeys(attempts ? { ArrowRight: startAt, ArrowLeft: onDone } : {})
  if (!attempts || !map || !suggested) return null

  return (
    <Page title="Check result">
      <section aria-label="The level to start from" className="flex flex-col items-start gap-5">
        <div className="flex flex-col gap-2">
          <p className="max-w-3xl text-3xl leading-tight font-extrabold text-balance md:text-4xl">
            The check suggests level {suggested}, {levelOf(suggested).name}.
          </p>
          <p className="max-w-2xl text-lg text-muted">
            {attempts.length
              ? 'It looks at finding notes (80% right, a median under 3 s with the mic on), triads, the pentatonic box and the drone degrees (80% right each). It never suggests above level 3: capstones open the rest.'
              : 'Nothing was saved in the check, so it starts at level 1.'}
          </p>
        </div>
        <Segmented
          label="Start at level"
          value={chosen}
          options={LEVELS.map((s) => [s.id, String(s.id)] as const)}
          onChange={setPick}
        />
        {chosen !== suggested && (
          <p className="text-lg">
            <span className="font-extrabold">Level {chosen}</span> · {levelOf(chosen).name}
          </p>
        )}
        {/* Stacked full width on a phone, so the primary stays on one line. */}
        <div className="flex flex-wrap items-center gap-2 phone:flex-col phone:items-stretch phone:self-stretch">
          <Button size="lg" kbd="ArrowLeft" onClick={onDone}>
            {level === chosen ? 'Back to Today' : level ? `Keep level ${level}` : 'Not now'}
          </Button>
          <Button variant="primary" size="lg" kbd="ArrowRight" onClick={startAt}>
            Start at level {chosen}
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
