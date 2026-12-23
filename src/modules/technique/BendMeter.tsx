import { IN_TUNE_CENTS } from '../../audio/check'
import { BEND_HOLD_MS, type BendResult } from '../../audio/dsp/bend'
import { Readout } from '../../ui/Verdict'

const TOP = 330
const STEPS = [
  [0, 'fret'],
  [100, '½'],
  [200, '1'],
  [300, '1½'],
] as const
const at = (cents: number) => `${(Math.max(0, Math.min(TOP, cents)) / TOP) * 100}%`

/**
 * The bend gauge: an engraved vertical scale from the fretted note up to 1½ steps, the target ±20¢ hatched, a needle
 * where the pitch is now (it eases, unless motion is reduced) and a hairline at the top of the bend. Beside it the
 * cents reached and the hold filling to 300 ms.
 */
export function BendMeter({ result, target, live }: { result: BendResult; target: number; live: boolean }) {
  const goal = target * 100
  const held = Math.min(1, result.heldMs / BEND_HOLD_MS)
  return (
    <div className="flex items-stretch gap-6 phone:gap-4">
      <div
        role="meter"
        aria-label="Bend, cents above the fretted note"
        aria-valuemin={0}
        aria-valuemax={300}
        aria-valuenow={live ? result.now : 0}
        aria-valuetext={live ? `${result.now} cents up, target ${goal}` : 'nothing heard'}
        className="grid h-56 shrink-0 grid-cols-[2.25rem_4.5rem] phone:h-40"
      >
        <div className="relative text-sm font-semibold text-muted tabular-nums" aria-hidden>
          {STEPS.map(([c, label]) => (
            <span key={c} className="absolute right-2 translate-y-1/2 leading-none" style={{ bottom: at(c) }}>
              {label}
            </span>
          ))}
        </div>
        <div className="relative border-l border-ink" aria-hidden>
          <span
            className="hatch absolute inset-x-0 border-y border-rule"
            style={{ bottom: at(goal - IN_TUNE_CENTS), top: `calc(100% - ${at(goal + IN_TUNE_CENTS)})` }}
          />
          {Array.from({ length: 7 }, (_, i) => i * 50).map((c) => (
            <span
              key={c}
              className={`absolute left-0 h-px bg-ink ${c % 100 ? 'w-2' : 'w-4'}`}
              style={{ bottom: at(c) }}
            />
          ))}
          {live && result.reached > 0 && (
            <span
              className="absolute inset-x-0 border-t border-dashed border-ink"
              style={{ bottom: at(result.reached) }}
            />
          )}
          {live && (
            <span
              className="absolute -left-2 -right-1 h-[3px] translate-y-1/2 bg-ink motion-safe:transition-[bottom] motion-safe:duration-150 motion-safe:ease-out"
              style={{ bottom: at(result.now) }}
            />
          )}
        </div>
      </div>
      <div className="flex min-w-0 flex-col justify-end gap-5 pb-1 phone:gap-3">
        <div>
          <p className="text-sm font-semibold text-muted">Reached</p>
          <Readout
            value={live ? result.reached : <span className="font-normal text-muted">–</span>}
            unit="¢"
          />
          <p className="text-sm text-muted">
            target {goal}¢ ±{IN_TUNE_CENTS}
          </p>
        </div>
        <div
          role="progressbar"
          aria-label={`Held on the target, aiming for ${BEND_HOLD_MS} ms`}
          aria-valuemin={0}
          aria-valuemax={BEND_HOLD_MS}
          aria-valuenow={Math.min(BEND_HOLD_MS, result.heldMs)}
          className="flex w-40 flex-col gap-1"
        >
          <span className="text-sm font-semibold text-muted">
            Held <span className="text-ink tabular-nums">{Math.min(result.heldMs, 999)} ms</span>
          </span>
          <span className="relative h-3 border-b border-line">
            <span
              className={`absolute bottom-0 left-0 ${held >= 1 ? 'hatch h-3 border border-ink' : 'h-[3px] bg-ink'}`}
              style={{ width: `${held * 100}%` }}
            />
            <span className="absolute right-0 bottom-0 h-3 w-px bg-ink" />
          </span>
          <span className="self-end text-sm text-muted">{BEND_HOLD_MS} ms</span>
        </div>
      </div>
    </div>
  )
}
