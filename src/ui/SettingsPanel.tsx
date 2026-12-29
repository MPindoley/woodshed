import { useState, type ReactNode } from 'react'
import { exportJson, NOT_SAVING } from '../data/db'
import { useDrafts, useSongs } from '../data/songs'
import { useRunning } from '../modules/today/running'
import { localDate } from '../practice/calendar'
import { TUNINGS } from '../theory/fretboard'
import { Button } from './Button'
import { Segmented, Select, Toggle } from './Field'
import { HINT_OPTIONS, LABEL_OPTIONS } from './options'
import { useSettings, type TuningId } from './settings'

const TUNING_OPTIONS = Object.values(TUNINGS).map((t) => [t.id as TuningId, t.name] as const)
const CAPOS = Array.from({ length: 10 }, (_, i) => [i, i ? `Fret ${i}` : 'None'] as const)

/** Download every saved attempt and song, the charts still being typed and the settings, as a JSON file the player keeps. */
async function downloadPractice() {
  const json = await exportJson(useSettings.getState(), { ...useSongs.getState(), ...useDrafts.getState() })
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `woodshed-practice-${localDate(Date.now())}.json`
  a.click()
  URL.revokeObjectURL(url)
}

/** Neck and display settings shared by every module, in the Neck sheet. */
export function SettingsPanel() {
  const { labels, hint, tuning, capo, frets, leftHanded, wood, theme, keepAwake, set } = useSettings()
  // While Today's hint fade is in charge, Hints shows the level in use, locked; the stored setting stays.
  const routine = useRunning((s) => s.hint)
  const [failed, setFailed] = useState(false)
  return (
    <div className="flex flex-col gap-6 px-4 py-5">
      <Group title="Neck">
        <Segmented
          label="Labels"
          value={labels}
          options={LABEL_OPTIONS}
          onChange={(labels) => set({ labels })}
        />
        <fieldset disabled={routine !== null} className="flex flex-col gap-1.5 disabled:opacity-60">
          <Segmented
            label="Hints"
            value={routine ?? hint}
            options={HINT_OPTIONS}
            onChange={(hint) => set({ hint })}
          />
          {routine && <p className="text-sm text-muted">Set by the routine</p>}
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Select
            label="Tuning"
            value={tuning}
            options={TUNING_OPTIONS}
            onChange={(tuning) => set({ tuning })}
          />
          <Select label="Capo" value={capo} options={CAPOS} onChange={(capo) => set({ capo })} />
        </div>
        <Segmented
          label="Frets"
          value={frets}
          options={[22, 24] as const}
          onChange={(frets) => set({ frets })}
        />
        <Segmented
          label="Board"
          value={wood}
          options={[
            ['engraved', 'Engraved'],
            ['rosewood', 'Rosewood'],
            ['maple', 'Maple'],
          ]}
          onChange={(wood) => set({ wood })}
        />
        <Toggle label="Left-handed" checked={leftHanded} onChange={(leftHanded) => set({ leftHanded })} />
      </Group>
      <Group title="Display">
        <Segmented
          label="Theme"
          value={theme}
          options={[
            ['system', 'System'],
            ['light', 'Paper'],
            ['dark', 'Plate'],
          ]}
          onChange={(theme) => set({ theme })}
        />
        <Toggle label="Keep the screen on" checked={keepAwake} onChange={(keepAwake) => set({ keepAwake })} />
      </Group>
      <Group title="Practice data">
        <p className="text-sm text-muted">Everything stays on this device. Export keeps a copy you own.</p>
        <Button
          className="self-start"
          onClick={() =>
            void downloadPractice().then(
              () => setFailed(false),
              () => setFailed(true),
            )
          }
        >
          Export practice data
        </Button>
        {failed && (
          <p role="alert" className="text-base">
            ✗ Nothing to export. {NOT_SAVING}
          </p>
        )}
      </Group>
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4">
      <h3 className="border-b border-ink pb-1.5 text-base font-extrabold">{title}</h3>
      {children}
    </section>
  )
}
