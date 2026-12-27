import { chordFunctions, type ChordFunction, type RealizedChord } from '../../theory/numbers'
import type { Key } from '../../theory/types'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { FN, NOTE, resolves } from './fn'
import type { Heard } from './useBacking'

export interface Spot {
  bar: number
  chord: number
}

/** The function rule with its letter, and an arrow where the chord resolves to the next one. */
export function FnRule({ func, arrow }: { func: ChordFunction; arrow?: boolean }) {
  return (
    <span aria-hidden className="flex w-full items-center gap-1.5 text-sm leading-none font-bold">
      <span className={`flex-1 ${FN[func].rule}`} />
      {FN[func].letter}
      {arrow && <Icon name="arrow-right" size={14} strokeWidth={2.25} className="-ml-1.5" />}
    </span>
  )
}

/** Columns a split bar takes, by its number of chords: on a phone one each, so every number stays readable. */
const SPAN = ['', '', 'col-span-2 md:col-span-1', 'col-span-3 md:col-span-2', 'col-span-4 md:col-span-2']

/**
 * One measure per bar: the number (or numeral), the chord symbol and its function rule. The chord the band is on
 * is boxed in heavy ink; while stopped, the selected chord is. The chords of a split bar share one frame.
 */
export function Timeline(props: {
  bars: RealizedChord[][]
  /** The song's own key: functions are measured from its tonic, whatever the numbers count from. */
  songKey: Key
  labels: 'nashville' | 'roman'
  heard: Heard | null
  selected: Spot
  onSelect: (s: Spot) => void
}) {
  const { bars, labels, heard, selected, onSelect } = props
  const functions = chordFunctions(bars.flat(), props.songKey)
  let n = 0
  return (
    <ol aria-label="Chart" className="grid grid-cols-4 gap-1.5">
      {bars.map((bar, b) => (
        <li
          key={b}
          className={`flex min-w-0 flex-wrap ${bar.length > 1 ? 'pt-px pl-px' : ''} ${SPAN[bar.length] ?? 'col-span-4'}`}
        >
          {bar.map((c, i) => {
            const { func, note } = functions[n++]!
            const now = !!heard && heard.bar === b && heard.chord === i
            const picked = !heard && selected.bar === b && selected.chord === i
            // 'I, 3 in the bass': the numeral large, the words on their own line.
            const [numeral = '', bass] = c.roman.split(', ')
            const long = (labels === 'roman' ? numeral : c.number).length > 5
            return (
              <button
                key={i}
                type="button"
                aria-current={now || undefined}
                aria-pressed={picked}
                onClick={() => onSelect({ bar: b, chord: i })}
                className={`relative flex min-h-20 min-w-0 flex-col gap-1 px-2 pt-2 pb-1.5 text-left transition-colors duration-150 ${bar.length > 1 ? '-mt-px -ml-px' : 'rounded-sm'} ${bar.length > 4 ? 'basis-1/4 md:min-w-20 md:flex-1' : 'flex-1'} ${now || picked ? 'z-10 border-[3px] border-ink' : 'border border-rule hover:z-10 hover:border-ink'}`}
              >
                <FnRule func={func} arrow={resolves(note)} />
                <span className={`truncate text-2xl font-extrabold ${long ? 'phone:text-lg/8' : ''}`}>
                  {labels === 'roman' ? music(numeral) : <NumberLabel label={c.number} />}
                </span>{' '}
                {labels === 'roman' && bass && <span className="text-sm leading-tight">{music(bass)}</span>}{' '}
                <span className="truncate text-base font-semibold">{music(c.symbol)}</span>
                {/* Named by what it shows, then the rest in words. */}
                <span className="sr-only">
                  , bar {b + 1}, {FN[func].name}
                  {note && `, ${NOTE[note]}`}
                </span>
              </button>
            )
          })}
        </li>
      ))}
    </ol>
  )
}
