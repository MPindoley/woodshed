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
  if (hit === 'hold' && number.length > 2)
    // Drawn out over a long number, whose corners a diamond would cut: the ends keep their points.
    return (
      <span className="relative -mt-[0.2em] mx-[0.45em] inline-block border-y-[1.75px] border-current py-[0.2em] leading-none">
        {['right-full', 'left-full -scale-x-100'].map((side) => (
          <svg
            key={side}
            aria-hidden
            viewBox="0 0 50 100"
            preserveAspectRatio="none"
            className={`absolute -inset-y-[1.75px] h-[calc(100%+3.5px)] w-[0.45em] ${side}`}
          >
            <path
              d="M50 0 0 50 50 100"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        ))}
        {label}
        <span className="sr-only">, struck once and held</span>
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
