import type { RealizedChord } from '../../theory/numbers'
import { NumberLabel } from '../../ui/NumberLabel'
import { FN } from './fn'
import type { Heard } from './useBacking'

export interface Spot {
  bar: number
  chord: number
}

/** One box per bar: number (or numeral), symbol and function. The bar the band is on is lit. */
export function Timeline(props: {
  bars: RealizedChord[][]
  labels: 'nashville' | 'roman'
  heard: Heard | null
  selected: Spot
  onSelect: (s: Spot) => void
}) {
  const { bars, labels, heard, selected, onSelect } = props
  const flat = bars.flat()
  let n = 0
  return (
    <ol aria-label="Chart" className="grid grid-cols-4 gap-2">
      {bars.map((bar, b) => (
        <li key={b} className="flex gap-1 rounded-lg border border-line p-1">
          {bar.map((c, i) => {
            const next = flat[(n + 1) % flat.length]!
            n++
            const resolves = c.func === 'dominant' && next.func === 'tonic'
            const on = heard
              ? heard.bar === b && heard.chord === i
              : selected.bar === b && selected.chord === i
            const fn = FN[c.func]
            return (
              <button
                key={i}
                type="button"
                aria-current={on || undefined}
                aria-label={`Bar ${b + 1}: ${c.symbol}, ${labels === 'roman' ? c.roman : c.number}, ${fn.name}${resolves ? ', resolves to the next chord' : ''}`}
                onClick={() => onSelect({ bar: b, chord: i })}
                className={`flex min-w-0 flex-1 flex-col items-start rounded-md border-t-4 px-2 py-1.5 text-left ${fn.border} ${on ? 'bg-accent text-bg' : 'hover:bg-line'}`}
              >
                <span className="flex w-full items-baseline justify-between gap-1">
                  <span className="text-2xl font-semibold">
                    {labels === 'roman' ? c.roman : <NumberLabel label={c.number} />}
                  </span>
                  <span aria-hidden className="text-sm">
                    {fn.letter}
                    {resolves && ' →'}
                  </span>
                </span>
                <span className="text-base">{c.symbol}</span>
              </button>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
