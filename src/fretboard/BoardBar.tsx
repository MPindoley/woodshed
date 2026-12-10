import { Segmented } from '../ui/Field'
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

/** Label mode and hint fade for the neck, shared by every module. */
export function BoardBar() {
  const { labels, hint, set } = useSettings()
  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
      <Segmented label="Labels" value={labels} options={LABELS} onChange={(labels) => set({ labels })} />
      <Segmented label="Hints" value={hint} options={HINTS} onChange={(hint) => set({ hint })} />
      <p className="pb-2 text-sm text-muted">Click a note to hear it. Drag across notes to play a path.</p>
    </div>
  )
}
