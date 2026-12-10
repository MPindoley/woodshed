import { MODE_ORDER, modeChanges, type Mode } from '../../theory/scales'
import { Segmented } from '../../ui/Field'
import { useKeys } from '../../ui/useKeys'

const MODE_NAME: Record<Mode, string> = {
  lydian: 'Lydian',
  major: 'Ionian',
  mixolydian: 'Mixolydian',
  dorian: 'Dorian',
  'natural-minor': 'Aeolian',
  phrygian: 'Phrygian',
  locrian: 'Locrian',
}
const short = (id: Mode) => MODE_NAME[id]

/** Same root, modes from bright to dark; ← and → step, and the changed degree is ringed on the neck. */
export function ModeColors(props: { mode: Mode; from?: Mode; onStep: (to: Mode) => void }) {
  const { mode, from, onStep } = props
  const at = MODE_ORDER.indexOf(mode)
  const step = (d: number) => {
    const to = MODE_ORDER[at + d]
    if (to) onStep(to)
  }
  useKeys({ ArrowLeft: () => step(-1), ArrowRight: () => step(1) })
  const added = from ? modeChanges(from, mode) : []
  const removed = from ? modeChanges(mode, from) : []
  return (
    <section
      aria-label="Mode colors"
      className="flex flex-col gap-3 rounded-xl border border-line bg-panel p-5"
    >
      <Segmented
        label="Brightest ← → darkest (arrow keys step)"
        value={mode}
        options={MODE_ORDER.map((m) => [m, short(m)] as const)}
        onChange={onStep}
      />
      <p className="text-lg" aria-live="polite">
        {from && added.length
          ? `${short(mode)}: ${added.join(', ')} instead of ${removed.join(', ')} (ringed), compared with ${short(from)}.`
          : 'Turn on the drone, play the scale, then step brighter or darker and listen to the one note that changes.'}
      </p>
    </section>
  )
}
