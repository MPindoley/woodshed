import { Segmented } from '../../ui/Field'
import { useSettings } from '../../ui/settings'
import { useTab } from '../../ui/useTab'
import { GUITAR_DRILLS, TECH } from './drills'
import { TechniqueDrill } from './TechniqueDrill'

const GUITARS = [
  ['electric', 'Electric'],
  ['acoustic', 'Acoustic'],
] as const

/** The Technique Lab: the guitar (the same choice as Today's Start), then its drills as tabs. */
export function Technique() {
  const guitar = useSettings((s) => s.guitar)
  const set = useSettings((s) => s.set)
  const tabs = GUITAR_DRILLS[guitar].map((id) => [id, TECH[id].title] as const)
  const [tab, setTab] = useTab(tabs)
  return (
    <TechniqueDrill
      id={tab}
      nav={
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-8">
          <Segmented label="Guitar" value={guitar} options={GUITARS} onChange={(v) => set({ guitar: v })} />
          <div className="min-w-0 lg:flex-1">
            <Segmented label="Drill" variant="tabs" value={tab} options={tabs} onChange={setTab} />
          </div>
        </div>
      }
    />
  )
}
