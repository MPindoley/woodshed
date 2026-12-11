import { Segmented, Select } from '../ui/Field'
import { useSettings, type HintLevel, type LabelMode } from '../ui/settings'

const LABELS: [LabelMode, string][] = [
  ['notes', 'Notes'],
  ['degrees', 'Degrees'],
  ['intervals', 'Intervals'],
  ['fingers', 'Fingers'],
  ['none', 'None'],
]
const HINTS: [HintLevel, string][] = [
  ['full', 'Labels'],
  ['dots', 'Dots'],
  ['ghost', 'Ghosted'],
  ['hidden', 'Hidden'],
]

/** Label mode and hint fade for the neck, shared by every module. On a phone: two compact selects. */
export function BoardBar() {
  const { labels, hint, set } = useSettings()
  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 phone:hidden">
        <Segmented label="Labels" value={labels} options={LABELS} onChange={(labels) => set({ labels })} />
        <Segmented label="Hints" value={hint} options={HINTS} onChange={(hint) => set({ hint })} />
        <p className="pb-2 text-sm text-muted">Click a note to hear it. Drag across notes to play a path.</p>
      </div>
      <div className="hidden items-center gap-3 px-2 phone:flex short:hidden">
        <Select
          inline
          label="Labels"
          value={labels}
          options={LABELS}
          onChange={(labels) => set({ labels })}
        />
        <Select inline label="Hints" value={hint} options={HINTS} onChange={(hint) => set({ hint })} />
        <p className="ml-auto text-xs leading-tight text-muted">Tap to hear, swipe to move</p>
      </div>
    </>
  )
}
