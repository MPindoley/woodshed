import { TUNINGS } from '../theory/fretboard'
import { Button } from './Button'
import { useSettings } from './settings'

/**
 * Above material written for standard tuning (licks, comping shapes, technique drills), which stays in it: says so
 * when the neck is set to another tuning. Its necks take `tuning={TUNINGS.standard}`.
 */
export function StandardTuning() {
  const tuning = useSettings((s) => s.tuning)
  const set = useSettings((s) => s.set)
  if (tuning === 'standard') return null
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <p className="text-base">
        Written for standard tuning. Your neck is set to <b>{TUNINGS[tuning].name}</b>.
      </p>
      <Button size="sm" onClick={() => set({ tuning: 'standard' })}>
        Set the neck to standard
      </Button>
    </div>
  )
}
