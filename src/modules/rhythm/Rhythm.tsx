import { useSearchParams } from 'react-router'
import { Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { CalibrateTab } from './CalibrateTab'
import { MetronomeTab } from './MetronomeTab'
import { MotionTab } from './MotionTab'

const TABS = [
  ['metronome', 'Metronome'],
  ['motion', 'Constant motion'],
  ['calibrate', 'Calibrate latency'],
] as const
type Tab = (typeof TABS)[number][0]

export function Rhythm() {
  const [params, setParams] = useSearchParams()
  const tab: Tab = TABS.find(([t]) => t === params.get('tab'))?.[0] ?? 'metronome'
  return (
    <Page title="Rhythm">
      <Segmented label="View" value={tab} options={TABS} onChange={(t) => setParams({ tab: t })} />
      {tab === 'metronome' && <MetronomeTab />}
      {tab === 'motion' && <MotionTab />}
      {tab === 'calibrate' && <CalibrateTab />}
    </Page>
  )
}
