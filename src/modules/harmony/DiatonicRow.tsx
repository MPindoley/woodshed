import { chordFunctions, type RealizedChord } from '../../theory/numbers'
import type { Key } from '../../theory/types'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { FN } from './fn'
import { FnRule } from './Timeline'

/** The key's own chords: tap one to hear it and add it to the chart. */
export function DiatonicRow(props: {
  chords: RealizedChord[]
  songKey: Key
  labels: 'nashville' | 'roman'
  onPick: (c: RealizedChord) => void
}) {
  return (
    <div
      role="group"
      aria-label="Chords in the key"
      className="flex flex-wrap gap-1.5 phone:grid phone:grid-cols-4"
    >
      {props.chords.map((c) => {
        const { func } = chordFunctions([c], props.songKey)[0]!
        return (
          <button
            key={c.symbol}
            type="button"
            onClick={() => props.onPick(c)}
            className="flex min-w-22 flex-col gap-1 rounded-sm border border-rule px-2.5 pt-2 pb-1.5 text-left transition-colors duration-150 hover:border-ink phone:min-w-0"
          >
            <FnRule func={func} />
            <span className="text-xl font-extrabold">
              {props.labels === 'roman' ? music(c.roman) : <NumberLabel label={c.number} />}
            </span>{' '}
            <span className="truncate text-base font-semibold">{music(c.symbol)}</span>
            <span className="sr-only">, {FN[func].name}: add to the chart</span>
          </button>
        )
      })}
    </div>
  )
}
