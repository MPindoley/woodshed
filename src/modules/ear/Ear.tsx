import { DEGREE_SETS, type DegreeSetId } from '../../theory/ear'
import { EAR_LEVELS } from '../../theory/ear-progressions'
import { Segmented, Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { Controls } from '../../ui/Page'
import { useTab } from '../../ui/useTab'
import { KEY_OPTIONS, asKey, numberedFrom } from '../harmony/store'
import { CallTab } from './CallTab'
import { DegreesDrill } from './DegreesTab'
import { DictationTab } from './DictationTab'
import { IntervalsTab } from './IntervalsTab'
import { ProgressionsTab } from './ProgressionsTab'
import { SingTab } from './SingTab'
import { useEar } from './store'

const TABS = [
  ['degrees', 'Degrees'],
  ['intervals', 'Intervals'],
  ['sing', 'Sing to fret'],
  ['call', 'Call and response'],
  ['progressions', 'Progressions'],
  ['dictation', 'Dictation'],
] as const
const INTERVAL_SETS = [
  ['basic', 'M2 m3 M3 P4 P5 P8'],
  ['all', 'All, m2 to the octave'],
] as const
const DIRECTIONS = [
  ['up', 'Up'],
  ['down', 'Down'],
  ['harmonic', 'Together'],
  ['mixed', 'Mixed'],
] as const
const label = <T,>(options: readonly (readonly [T, string])[], value: T) =>
  options.find(([v]) => v === value)?.[1] ?? ''

/** Ear and audiation: hear it, sing it, play it. Each drill first, its settings folded below it. */
export function Ear() {
  const [tab, setTab] = useTab(TABS)
  const e = useEar()
  const key = asKey(e.key)
  const keyName = music(label(KEY_OPTIONS, e.key))
  const keySelect = (
    <Select
      label="Key"
      value={e.key}
      options={KEY_OPTIONS.map(([v, t]) => [v, music(t)] as const)}
      onChange={(k) => e.set({ key: k })}
    />
  )
  const header = <Segmented label="Drill" variant="tabs" value={tab} options={TABS} onChange={setTab} />
  switch (tab) {
    case 'degrees':
      return (
        <DegreesDrill
          tonic={key.tonic}
          set={e.degrees}
          header={header}
          summary={`${keyName} · ${music(DEGREE_SETS[e.degrees].name)}`}
          options={
            <Controls>
              {keySelect}
              <Select
                label="Degrees"
                value={e.degrees}
                options={(Object.keys(DEGREE_SETS) as DegreeSetId[]).map(
                  (id) => [id, music(DEGREE_SETS[id].name)] as const,
                )}
                onChange={(degrees) => e.set({ degrees })}
              />
            </Controls>
          }
        />
      )
    case 'intervals':
      return (
        <IntervalsTab
          header={header}
          summary={`${label(INTERVAL_SETS, e.intervals)} · ${label(DIRECTIONS, e.direction).toLowerCase()}`}
          options={
            <Controls>
              <Select
                label="Intervals"
                value={e.intervals}
                options={INTERVAL_SETS}
                onChange={(intervals) => e.set({ intervals })}
              />
              <Select
                label="Direction"
                value={e.direction}
                options={DIRECTIONS}
                onChange={(direction) => e.set({ direction })}
              />
            </Controls>
          }
        />
      )
    case 'sing':
      return <SingTab keyOf={key} header={header} options={keySelect} summary={keyName} />
    case 'call':
      return <CallTab tonic={key.tonic} header={header} options={keySelect} summary={keyName} />
    case 'dictation':
      return <DictationTab tonic={key.tonic} header={header} options={keySelect} summary={keyName} />
    case 'progressions':
      return (
        <ProgressionsTab
          key={`${e.key}:${e.progLevel}`}
          // Progression levels are in a major key; a minor key uses its relative major.
          tonic={numberedFrom(key, 'relative').tonic}
          minor={key.mode === 'minor' ? key.tonic : undefined}
          level={e.progLevel}
          header={header}
          summary={`${keyName} · level ${e.progLevel}`}
          options={
            <Controls>
              {keySelect}
              <Select
                label="Level"
                value={e.progLevel}
                options={EAR_LEVELS.map((l, i) => [i + 1, music(`${i + 1}: ${l}`)] as const)}
                onChange={(progLevel) => e.set({ progLevel })}
              />
            </Controls>
          }
        />
      )
  }
}
