import type { RealizedChord } from '../../theory/numbers'
import { NumberLabel } from '../../ui/NumberLabel'
import { FN } from './fn'

/** The key's own chords: click one to hear it and add it to the chart. */
export function DiatonicRow(props: {
  chords: RealizedChord[]
  labels: 'nashville' | 'roman'
  onPick: (c: RealizedChord) => void
}) {
  return (
    <div role="group" aria-label="Chords in the key" className="flex flex-wrap gap-2">
      {props.chords.map((c) => {
        const fn = FN[c.func]
        return (
          <button
            key={c.symbol}
            type="button"
            onClick={() => props.onPick(c)}
            aria-label={`Add ${c.symbol} (${props.labels === 'roman' ? c.roman : c.number}, ${fn.name})`}
            className={`flex min-w-20 flex-col items-start rounded-md border border-t-4 border-line px-3 py-1.5 hover:border-muted ${fn.border}`}
          >
            <span className="flex w-full justify-between gap-2 text-lg font-semibold">
              {props.labels === 'roman' ? c.roman : <NumberLabel label={c.number} />}
              <span aria-hidden className="text-sm font-normal text-muted">
                {fn.letter}
              </span>
            </span>
            <span className="text-sm">{c.symbol}</span>
          </button>
        )
      })}
    </div>
  )
}
