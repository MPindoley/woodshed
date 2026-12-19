import { MODE_ORDER, SCALES, modeChanges, type Mode } from '../../theory/scales'
import { Kbd } from '../../ui/Kbd'
import { music } from '../../ui/music'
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

/**
 * Same root, modes from bright to dark, one row each with its degrees in columns; each row rings the one degree
 * it flattens from the row above. ← and → step, and the changed degree is ringed on the neck.
 */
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
    <section aria-label="Mode colors" className="flex flex-col gap-3 border-t border-ink pt-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-xl font-extrabold">Mode colors</h2>
        <p className="flex items-center gap-1.5 text-base text-muted">
          Brightest to darkest
          <span className="contents pointer-coarse:hidden">
            {' '}
            · <Kbd k="ArrowLeft" /> <Kbd k="ArrowRight" /> step
          </span>
        </p>
      </div>
      <ol className="flex max-w-xl flex-col" aria-label="Modes, brightest first">
        {MODE_ORDER.map((m, k) => {
          const flat = k > 0 ? modeChanges(MODE_ORDER[k - 1]!, m) : []
          const on = m === mode
          return (
            <li key={m} className="border-b border-line first:border-t">
              <button
                type="button"
                aria-pressed={on}
                aria-label={`${short(m)}: ${music(SCALES[m].formula.join(' '))}${flat.length ? `, flattens the ${music(flat.join(', '))}` : ''}`}
                onClick={() => onStep(m)}
                className={`grid min-h-11 w-full grid-cols-[6rem_repeat(7,minmax(0,1fr))] items-center rounded-sm px-1.5 text-left text-base tabular-nums transition-colors duration-150 ${on ? 'font-extrabold ring-[2.5px] ring-ink ring-inset' : 'hover:bg-ink/[0.06]'}`}
              >
                <span className={on ? '' : 'font-semibold'}>{short(m)}</span>
                {SCALES[m].formula.map((d) => (
                  <span key={d} className="grid place-items-center">
                    {/* A word space for the button's name; a grid doesn't render it. */}{' '}
                    <span
                      className={`grid size-8 place-items-center ${flat.includes(d) ? 'rounded-full border-[1.5px] border-current' : ''}`}
                    >
                      {music(d)}
                    </span>
                  </span>
                ))}
              </button>
            </li>
          )
        })}
      </ol>
      <p className="text-lg" aria-live="polite">
        {from && added.length
          ? `${short(mode)}: ${music(added.join(', '))} instead of ${music(removed.join(', '))} (ringed on the neck), compared with ${short(from)}.`
          : 'Turn on the drone, play the scale, then step brighter or darker and listen to the one note that changes.'}
      </p>
    </section>
  )
}
