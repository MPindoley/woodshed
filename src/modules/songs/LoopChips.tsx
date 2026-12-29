import { memo, useEffect, useRef } from 'react'
import { sectionsOf, type SongBar } from '../../theory/song'
import { Chip } from '../../ui/Button'
import { barWords, type Loop } from './loop'

// On a phone the row scrolls sideways to the screen's edge instead of wrapping into a wall (padded for the focus ring).
const ROW =
  'flex flex-wrap gap-1.5 phone:-mx-4 phone:-my-1.5 phone:flex-nowrap phone:scroll-px-4 phone:overflow-x-auto phone:px-4 phone:py-1.5 phone:[&>*]:shrink-0'

/** What goes round: the whole song, one of its sections, or the bars he tapped on the sheet. */
export const LoopChips = memo(function LoopChips(props: {
  bars: readonly SongBar[]
  loop: Loop | null
  onPick: (loop: Loop | null) => void
}) {
  const { bars, loop, onPick } = props
  const row = useRef<HTMLDivElement>(null)
  // Only the row moves: `scrollIntoView` would pull the page up to it from the bars he taps.
  useEffect(() => {
    const a = row.current!.getBoundingClientRect()
    const b = row.current!.querySelector('[aria-pressed=true]')!.getBoundingClientRect()
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    row.current!.scrollBy({
      left: (b.left + b.right - a.left - a.right) / 2,
      behavior: still ? 'auto' : 'smooth',
    })
  }, [loop])
  const sections = sectionsOf(bars)
  const own = loop && !(sections.length > 1 && sections.some((s) => s.from === loop[0] && s.to === loop[1]))
  const choices: { name: string; loop: Loop | null }[] = [
    { name: 'Whole song', loop: null },
    ...(sections.length > 1 ? sections.map((s) => ({ name: s.name, loop: [s.from, s.to] as const })) : []),
    ...(own ? [{ name: barWords(loop).replace('b', 'B'), loop }] : []),
  ]
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 phone:block">
      <div ref={row} role="group" aria-label="What to loop" className={ROW}>
        {choices.map((c, i) => {
          const on = String(c.loop) === String(loop)
          return (
            <Chip
              key={i}
              state={on ? 'selected' : 'idle'}
              aria-pressed={on}
              className="whitespace-nowrap"
              onClick={() => onPick(c.loop)}
            >
              {c.name}
            </Chip>
          )
        })}
      </div>
      {/* On its own line on a phone, where the row ends off the screen; gone once he has a loop. */}
      {!loop && <p className="text-base text-muted phone:mt-2">or tap its first and last bar below</p>}
    </div>
  )
})
