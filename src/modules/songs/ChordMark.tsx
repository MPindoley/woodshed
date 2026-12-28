import { NumberLabel } from '../../ui/NumberLabel'
import type { ShownChord } from './sheet'

/** A chord's number: an arrow before one that is pushed, a diamond around one that is struck once and held. */
export function ChordMark({ chord: { number, hit } }: { chord: Pick<ShownChord, 'number' | 'hit'> }) {
  const label = <NumberLabel label={number} />
  if (hit === 'push')
    return (
      <span className="inline-flex items-center gap-[0.15em]">
        <svg aria-hidden viewBox="0 0 10 10" className="size-[0.55em]" fill="currentColor">
          <path d="M0 0 10 5 0 10Z" />
        </svg>
        {label}
        <span className="sr-only">, an 8th early</span>
      </span>
    )
  if (hit === 'hold')
    return (
      <span className="relative inline-grid place-items-center -mt-[0.4em] px-[0.65em] py-[0.4em] leading-none">
        <svg
          aria-hidden
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 size-full overflow-visible"
        >
          <path
            d="M50 0 100 50 50 100 0 50Z"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.75}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {label}
        <span className="sr-only">, struck once and held</span>
      </span>
    )
  return label
}
