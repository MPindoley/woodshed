import { Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useTab } from '../../ui/useTab'
import { CalibrateTab } from './CalibrateTab'
import { MetronomeTab } from './MetronomeTab'
import { MotionTab } from './MotionTab'

const TABS = [
  ['metronome', 'Metronome'],
  ['motion', 'Constant motion'],
  ['calibrate', 'Calibrate'],
] as const

export function Rhythm() {
  const [tab, setTab] = useTab(TABS)
  return (
    <Page title="Rhythm">
      <Segmented label="View" variant="tabs" value={tab} options={TABS} onChange={setTab} />
      {tab === 'metronome' && <MetronomeTab />}
      {tab === 'motion' && <MotionTab />}
      {tab === 'calibrate' && <CalibrateTab />}
    </Page>
  )
}
