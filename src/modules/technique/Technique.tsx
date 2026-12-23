import { Segmented, Select } from '../../ui/Field'
import { useSettings } from '../../ui/settings'
import { useTab } from '../../ui/useTab'
import { GUITAR_DRILLS, TECH } from './drills'
import { TechniqueDrill } from './TechniqueDrill'

const GUITARS = [
  ['electric', 'Electric'],
  ['acoustic', 'Acoustic'],
] as const

/**
 * The Technique Lab: the guitar (the same choice as Today's Start), then its drills as tabs; on a phone, where the
 * tabs would scroll out of sight, two selects on one row.
 */
export function Technique() {
  const guitar = useSettings((s) => s.guitar)
  const set = useSettings((s) => s.set)
  const tabs = GUITAR_DRILLS[guitar].map((id) => [id, TECH[id].title] as const)
  const [tab, setTab] = useTab(tabs)
  const setGuitar = (v: (typeof GUITARS)[number][0]) => set({ guitar: v })
  return (
    <TechniqueDrill
      id={tab}
      nav={
        <>
          <div className="flex flex-col gap-3 phone:hidden lg:flex-row lg:items-end lg:gap-8">
            <Segmented label="Guitar" value={guitar} options={GUITARS} onChange={setGuitar} />
            <div className="min-w-0 lg:flex-1">
              <Segmented label="Drill" variant="tabs" value={tab} options={tabs} onChange={setTab} />
            </div>
          </div>
          <div className="hidden grid-cols-[auto_minmax(0,20rem)] justify-start gap-3 phone:grid">
            <Select label="Guitar" value={guitar} options={GUITARS} onChange={setGuitar} />
            <Select label="Drill" value={tab} options={tabs} onChange={setTab} />
          </div>
        </>
      }
    />
  )
}
