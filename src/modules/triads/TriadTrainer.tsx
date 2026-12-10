import { useState } from 'react'
import { Segmented } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { ClimbDrill } from './ClimbDrill'
import { Explore } from './Explore'
import { FindDrill } from './FindDrill'
import { ProgressionDrill } from './ProgressionDrill'

type Mode = 'explore' | 'find' | 'progression' | 'climb'

export function TriadTrainer() {
  const [mode, setMode] = useState<Mode>('explore')
  const header = (
    <Controls>
      <Segmented
        label="Mode"
        value={mode}
        options={[
          ['explore', 'Explore'],
          ['find', 'Find it'],
          ['progression', 'Progression'],
          ['climb', 'Climb the key'],
        ]}
        onChange={setMode}
      />
    </Controls>
  )
  if (mode === 'find') return <FindDrill header={header} />
  if (mode === 'progression') return <ProgressionDrill header={header} />
  if (mode === 'climb') return <ClimbDrill header={header} />
  return <Explore header={header} />
}
