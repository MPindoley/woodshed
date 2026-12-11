import { useState, type ReactNode } from 'react'
import { DEGREE_SETS, type DegreeSetId } from '../../theory/ear'
import { EAR_LEVELS } from '../../theory/ear-progressions'
import { Segmented, Select } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { KEY_OPTIONS, asKey, numberedFrom } from '../harmony/store'
import { CallTab } from './CallTab'
import { DegreesDrill } from './DegreesTab'
import { IntervalsTab } from './IntervalsTab'
import { ProgressionsTab } from './ProgressionsTab'
import { SingTab } from './SingTab'
import { useEar } from './store'

type Tab = 'degrees' | 'intervals' | 'sing' | 'call' | 'progressions'
const TABS: [Tab, string][] = [
  ['degrees', 'Degrees'],
  ['intervals', 'Intervals'],
  ['sing', 'Sing to fret'],
  ['call', 'Call and response'],
  ['progressions', 'Progressions'],
]

/** Ear and audiation: hear it, sing it, play it. */
export function Ear() {
  const [tab, setTab] = useState<Tab>('degrees')
  const e = useEar()
  const key = asKey(e.key)
  const keySelect = (
    <Select label="Key" value={e.key} options={KEY_OPTIONS} onChange={(k) => e.set({ key: k })} />
  )
  const header = (extra: ReactNode) => (
    <Controls>
      <Segmented label="Drill" value={tab} options={TABS} onChange={setTab} />
      {extra}
    </Controls>
  )
  switch (tab) {
    case 'degrees':
      return (
        <DegreesDrill
          tonic={key.tonic}
          set={e.degrees}
          header={header(
            <>
              {keySelect}
              <Select
                label="Degrees"
                value={e.degrees}
                options={(Object.keys(DEGREE_SETS) as DegreeSetId[]).map(
                  (id) => [id, DEGREE_SETS[id].name] as const,
                )}
                onChange={(degrees) => e.set({ degrees })}
              />
            </>,
          )}
        />
      )
    case 'intervals':
      return (
        <IntervalsTab
          header={header(
            <>
              <Select
                label="Intervals"
                value={e.intervals}
                options={[
                  ['basic', 'M2 m3 M3 P4 P5 P8'],
                  ['all', 'All, m2 to the octave'],
                ]}
                onChange={(intervals) => e.set({ intervals })}
              />
              <Select
                label="Direction"
                value={e.direction}
                options={[
                  ['up', 'Up'],
                  ['down', 'Down'],
                  ['harmonic', 'Together'],
                  ['mixed', 'Mixed'],
                ]}
                onChange={(direction) => e.set({ direction })}
              />
            </>,
          )}
        />
      )
    case 'sing':
      return <SingTab keyOf={key} header={header(keySelect)} />
    case 'call':
      return <CallTab tonic={key.tonic} header={header(keySelect)} />
    case 'progressions':
      return (
        <ProgressionsTab
          key={`${e.key}:${e.progLevel}`}
          // Progression levels are in a major key; a minor key uses its relative major.
          tonic={numberedFrom(key, 'relative').tonic}
          level={e.progLevel}
          header={header(
            <>
              {keySelect}
              <Select
                label="Level"
                value={e.progLevel}
                options={EAR_LEVELS.map((l, i) => [i + 1, `${i + 1}: ${l}`] as const)}
                onChange={(progLevel) => e.set({ progLevel })}
              />
            </>,
          )}
        />
      )
  }
}
