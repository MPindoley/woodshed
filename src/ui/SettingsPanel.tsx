import { exportJson } from '../data/db'
import { TUNINGS } from '../theory/fretboard'
import { Segmented, Select, Toggle } from './Field'
import { useSettings, type TuningId } from './settings'

const TUNING_OPTIONS = Object.values(TUNINGS).map((t) => [t.id as TuningId, t.name] as const)
const CAPOS = Array.from({ length: 10 }, (_, i) => [i, i ? `Fret ${i}` : 'None'] as const)

/** Download every saved attempt as a JSON file the player keeps. */
async function downloadPractice() {
  const url = URL.createObjectURL(new Blob([await exportJson()], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `woodshed-practice-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Neck settings shared by every module. */
export function SettingsPanel() {
  const { tuning, capo, frets, leftHanded, wood, keepAwake, set } = useSettings()
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-3 border-b border-line bg-panel px-6 py-4 phone:border-b-0 phone:px-4">
      <Select label="Tuning" value={tuning} options={TUNING_OPTIONS} onChange={(tuning) => set({ tuning })} />
      <Select label="Capo" value={capo} options={CAPOS} onChange={(capo) => set({ capo })} />
      <Segmented
        label="Frets"
        value={frets}
        options={[22, 24] as const}
        onChange={(frets) => set({ frets })}
      />
      <Segmented
        label="Wood"
        value={wood}
        options={[
          ['rosewood', 'Rosewood'],
          ['maple', 'Maple'],
        ]}
        onChange={(wood) => set({ wood })}
      />
      <Toggle label="Left-handed" checked={leftHanded} onChange={(leftHanded) => set({ leftHanded })} />
      <Toggle label="Keep the screen on" checked={keepAwake} onChange={(keepAwake) => set({ keepAwake })} />
      <button
        type="button"
        className="ml-auto rounded-md border border-line px-4 py-2 text-base hover:border-muted"
        onClick={() => void downloadPractice()}
      >
        Export practice data
      </button>
    </div>
  )
}
