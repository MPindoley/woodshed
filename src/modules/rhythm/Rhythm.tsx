import { useCallback, useState, type ReactNode } from 'react'
import { useMic } from '../../audio/mic'
import { Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useSettings } from '../../ui/settings'
import { usePhone } from '../../ui/usePhone'
import { useTab } from '../../ui/useTab'
import { CalibrateTab } from './CalibrateTab'
import { CompTab } from './CompTab'
import { MetronomeTab } from './MetronomeTab'
import { MotionTab } from './MotionTab'
import { RushDrag } from './parts'

const TABS = [
  ['metronome', 'Metronome'],
  ['motion', 'Constant motion'],
  ['comp', 'Comping'],
  ['calibrate', 'Calibrate'],
] as const
/** On a phone all four fit across. */
const SHORT = [
  ['metronome', 'Click'],
  ['motion', 'Motion'],
  ['comp', 'Comping'],
  ['calibrate', 'Calibrate'],
] as const

export function Rhythm() {
  const [tab, setTab] = useTab(TABS)
  const phone = usePhone()
  const calibrated = useSettings((s) => s.latencyMs !== null)
  const micOn = useMic((m) => m.status === 'on')
  // Every calibrated hit on this page since it opened, for the rush-and-drag histogram.
  const [visit, setVisit] = useState<number[]>([])
  const onHit = useCallback((ms: number) => {
    if (useSettings.getState().latencyMs !== null) setVisit((v) => [...v, ms])
  }, [])
  const frame = (content: ReactNode, board?: ReactNode) => (
    <Page title="Rhythm" board={board}>
      <Segmented label="View" variant="tabs" value={tab} options={phone ? SHORT : TABS} onChange={setTab} />
      {content}
      {/* Uncalibrated with the mic on, the tab's own timing strip asks for calibration. */}
      {tab !== 'calibrate' && (calibrated || !micOn) && (
        <RushDrag offsets={visit} calibrated={calibrated} onClear={() => setVisit([])} />
      )}
    </Page>
  )
  // Comping puts its shapes on the neck, so it frames the page itself.
  if (tab === 'comp') return <CompTab frame={frame} onHit={onHit} />
  return frame(
    <>
      {tab === 'metronome' && <MetronomeTab onHit={onHit} />}
      {tab === 'motion' && <MotionTab onHit={onHit} />}
      {tab === 'calibrate' && <CalibrateTab />}
    </>,
  )
}
