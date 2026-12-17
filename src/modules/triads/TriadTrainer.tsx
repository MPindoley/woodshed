import { Segmented } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { useTab } from '../../ui/useTab'
import { ClimbDrill } from './ClimbDrill'
import { Explore } from './Explore'
import { FindDrill } from './FindDrill'
import { ProgressionDrill } from './ProgressionDrill'

const MODES = [
  ['explore', 'Explore'],
  ['find', 'Find it'],
  ['progression', 'Progression'],
  ['climb', 'Climb the key'],
] as const

export function TriadTrainer() {
  const [mode, setMode] = useTab(MODES)
  const header = (
    <Controls>
      <Segmented label="Mode" value={mode} options={MODES} onChange={setMode} />
    </Controls>
  )
  if (mode === 'find') return <FindDrill header={header} />
  if (mode === 'progression') return <ProgressionDrill header={header} />
  if (mode === 'climb') return <ClimbDrill header={header} />
  return <Explore header={header} />
}
