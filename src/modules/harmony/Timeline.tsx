import type { RealizedChord } from '../../theory/numbers'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { FN } from './fn'
import type { Heard } from './useBacking'

export interface Spot {
  bar: number
  chord: number
}

/**
 * One measure per bar: the number (or numeral), the chord symbol and its function rule. The chord the band is on
 * is boxed in heavy ink; while stopped, the selected chord is filled.
 */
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
    <ol aria-label="Chart" className="grid grid-cols-4 gap-1.5">
      {bars.map((bar, b) => (
        <li key={b} className="flex min-w-0 gap-1">
          {bar.map((c, i) => {
            const next = flat[(n + 1) % flat.length]!
            n++
            const resolves = c.func === 'dominant' && next.func === 'tonic'
            const now = !!heard && heard.bar === b && heard.chord === i
            const picked = !heard && selected.bar === b && selected.chord === i
            const fn = FN[c.func]
            return (
              <button
                key={i}
                type="button"
                aria-current={now || undefined}
                aria-pressed={picked}
                onClick={() => onSelect({ bar: b, chord: i })}
                className={`flex min-h-20 min-w-0 flex-1 flex-col gap-1 rounded-sm px-2 pt-2 pb-1.5 text-left transition-colors duration-150 ${now || picked ? 'border-[3px] border-ink' : 'border border-line hover:border-ink'}`}
              >
                <span aria-hidden className={`block w-full ${fn.rule}`} />
                <span className="flex w-full items-baseline justify-between gap-1">
                  <span className="truncate text-2xl font-extrabold">
                    {labels === 'roman' ? music(c.roman) : <NumberLabel label={c.number} />}
                  </span>
                  <span aria-hidden className="flex shrink-0 items-center text-sm font-bold">
                    {fn.letter}
                    {resolves && <Icon name="arrow-right" size={14} strokeWidth={2.25} />}
                  </span>
                </span>{' '}
                <span className="truncate text-base font-semibold">{music(c.symbol)}</span>
                {/* Named by what it shows, then the rest in words. */}
                <span className="sr-only">
                  , bar {b + 1}, {fn.name}
                  {resolves && ', resolves to the next chord'}
                </span>
              </button>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
