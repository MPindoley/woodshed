import { useContext } from 'react'
import { Segmented, Select } from '../ui/Field'
import { HintContext, useSettings, type HintLevel, type LabelMode } from '../ui/settings'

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

/**
 * Label mode and hint fade for the neck, shared by every module. On a phone: two compact selects. While Today's
 * hint fade is in charge the Hints control shows its level, locked, and the stored setting stays as it was.
 */
export function BoardBar() {
  const { labels, hint: chosen, set } = useSettings()
  const routine = useContext(HintContext)
  const hint = routine ?? chosen
  const lock = routine !== null
  const note = lock && <span className="text-sm leading-tight text-muted">Set by the routine</span>
  const dim = lock ? 'opacity-70' : ''
  return (
    <>
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2 phone:hidden">
        <Segmented label="Labels" value={labels} options={LABELS} onChange={(labels) => set({ labels })} />
        <fieldset disabled={lock} className={`flex items-end gap-3 ${dim}`}>
          <Segmented label="Hints" value={hint} options={HINTS} onChange={(hint) => set({ hint })} />
          {note && <p className="pb-2">{note}</p>}
        </fieldset>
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
        <fieldset disabled={lock} className={`flex items-center gap-2 ${dim}`}>
          <Select inline label="Hints" value={hint} options={HINTS} onChange={(hint) => set({ hint })} />
          {note}
        </fieldset>
      </div>
    </>
  )
}
