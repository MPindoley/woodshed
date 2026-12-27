import { memo, useEffect, useState } from 'react'
import { db, type Attempt, type PracticeSession, type TakeRecording } from '../../data/db'
import { localDate } from '../../practice/calendar'
import { AREAS, MIN_TRIES, areaAttempts, mastery } from '../../practice/progress'
import { Panel } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { BehindSheet, type Behind } from './BehindSheet'
import { EarBars } from './EarBars'
import { HeatMap } from './HeatMap'
import { Minutes } from './Minutes'
import { Reading } from './parts'
import { SkillMap } from './SkillMap'
import { Takes } from './Takes'
import { TempoCharts } from './TempoCharts'
import { TimingWeeks } from './TimingWeeks'

interface Data {
  attempts: Attempt[]
  sessions: PracticeSession[]
  takes: TakeRecording[]
  now: number
}

/**
 * Progress: the skill map and the views behind it, each with a plain reading on top. It reports what was played;
 * every number opens the attempts it stands on.
 */
export function Progress() {
  const [data, setData] = useState<Data | null>(null)
  const [behind, setBehind] = useState<Behind | null>(null)
  useEffect(() => {
    void Promise.all([db.attempts.toArray(), db.sessions.toArray(), db.recordings.toArray()])
      .catch((): [Attempt[], PracticeSession[], TakeRecording[]] => [[], [], []]) // no IndexedDB: nothing saved
      .then(([attempts, sessions, takes]) => setData({ attempts, sessions, takes, now: Date.now() }))
  }, [])

  if (!data)
    return (
      <Page title="Progress">
        <p className="text-lg text-muted">Reading your practice…</p>
      </Page>
    )
  return (
    <Page title="Progress">
      <Views data={data} open={setBehind} />
      {behind && <BehindSheet behind={behind} onClose={() => setBehind(null)} />}
    </Page>
  )
}

/** Every view, drawn again only for new data: opening and closing the sheet over them costs nothing. */
const Views = memo(function Views({ data, open }: { data: Data; open: (b: Behind) => void }) {
  const { attempts, sessions, takes, now } = data
  const m = mastery(attempts, now)
  const tried = AREAS.some((a) => m[a.id].tries)
  return (
    <>
      <Panel title="Skill map">
        <Reading>
          {tried
            ? `Each score comes from the area's last 40 tries, once it has ${MIN_TRIES}, and opens them; 100 means the target under it is met.`
            : `Nothing saved yet. Each area gets a score after ${MIN_TRIES} tries at its drills; 100 means the target under it is met.`}
        </Reading>
        <SkillMap
          mastery={m}
          onOpen={(area) => {
            const a = AREAS.find((x) => x.id === area)!
            const tries = areaAttempts(attempts, now)[area]
            const { score } = m[area]
            open({
              title: score === null ? `${a.name}: no score yet` : `${a.name}: ${score} of 100`,
              note:
                score === null
                  ? `${tries.length} of the ${MIN_TRIES} tries a score needs.`
                  : `The ${tries.length} tries this score comes from.`,
              attempts: tries,
            })
          }}
        />
      </Panel>
      <Panel title="Fretboard notes">
        <HeatMap attempts={attempts} open={open} />
      </Panel>
      <Panel title="Tempo">
        <TempoCharts attempts={attempts} open={open} />
      </Panel>
      <Panel title="Ear">
        <EarBars attempts={attempts} open={open} />
      </Panel>
      <Panel title="Timing by week">
        <TimingWeeks attempts={attempts} today={localDate(now)} open={open} />
      </Panel>
      <Panel title="Minutes by area">
        <Minutes sessions={sessions} open={open} />
      </Panel>
      <Panel title="Before and after">
        <Takes takes={takes} />
      </Panel>
    </>
  )
})
