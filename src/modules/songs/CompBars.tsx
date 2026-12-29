import type { CompSpan } from '../../practice/comp'
import { Check } from '../../ui/Button'
import { music } from '../../ui/music'
import { ChordMark } from './ChordMark'

/** Bars a line, as in the chart. */
const LINE = 4

/**
 * A run's bars as they are played, repeats written out: each chord is checked off as it is heard, and the bar that sounds
 * is boxed. While it runs, the line he is in and the next one; else all of it.
 */
export function CompBars(props: {
  spans: readonly CompSpan[]
  /** Per bar played: the band sits out. */
  silent: readonly boolean[]
  heard: readonly boolean[]
  /** The place in the run that sounds; null when it doesn't run. */
  step: number | null
}) {
  const { spans, silent, heard, step } = props
  const from = step === null ? 0 : Math.floor(Math.max(0, step) / LINE) * LINE
  const to = step === null ? silent.length : from + 2 * LINE
  return (
    <ol className="grid max-w-3xl grid-cols-4 gap-1.5" aria-label="Bars">
      {silent.slice(from, to).map((rests, k) => {
        const at = from + k
        const own = spans.flatMap((s, i) => (s.step === at ? [{ s, i }] : []))
        const on = spans.findLast((s) => s.step < at)
        const many = own.length > 2 // no room for their names too
        const all = own.length > 0 && own.every(({ i }) => heard[i])
        return (
          <li
            key={at}
            aria-current={step === at ? 'step' : undefined}
            className={`relative flex min-h-13 min-w-0 flex-wrap items-center justify-evenly gap-x-1 rounded-sm px-0.5 pt-2.5 pb-1 ${step === at ? 'border-[2.5px] border-ink' : all ? 'border border-line text-muted' : 'border border-rule'}`}
          >
            <span className="sr-only">Bar {at + 1}: </span>
            {own.map(({ s, i }) => (
              <span key={i} className="relative flex flex-col items-center leading-tight">
                {heard[i] && <Check className="absolute -top-1.5 size-2.5" />}
                <span
                  className={`font-extrabold whitespace-nowrap ${own.length > 1 || s.number.length > 8 ? 'text-base' : 'text-lg'}`}
                >
                  <ChordMark chord={s} />
                </span>
                <span className={many ? 'sr-only' : 'text-sm'}>{music(s.symbol)}</span>
                {heard[i] && <span className="sr-only">, heard</span>}
              </span>
            ))}
            {!own.length && (
              <span className="text-lg text-muted">
                {rests || !on ? (
                  'N.C.'
                ) : (
                  <>
                    <span aria-hidden>–</span>
                    <span className="sr-only">{music(on.symbol)} goes on</span>
                  </>
                )}
              </span>
            )}
          </li>
        )
      })}
    </ol>
  )
}
