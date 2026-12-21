import { AREAS, type Area } from '../../practice/progress'
import { Num } from './parts'

/**
 * The seven areas, each with its mastery out of 100 (100 = SPEC's success target): a ruled scale hatched up to the
 * score, with the number beside it, so it never relies on the bar alone. `null` = nothing saved for that area yet.
 * `compact` (Today's snapshot) leaves out the target lines. With `onOpen`, each score is a button that opens the tries
 * behind it.
 */
export function SkillMap({
  mastery,
  compact = false,
  onOpen,
}: {
  mastery: Record<Area, number | null>
  compact?: boolean
  onOpen?: (area: Area) => void
}) {
  return (
    <ul className={`flex flex-col ${compact ? 'gap-2' : 'gap-4'}`}>
      {AREAS.map((a) => {
        const m = mastery[a.id]
        return (
          <li key={a.id} className="flex flex-col gap-1">
            <div className="grid grid-cols-[minmax(8rem,10rem)_minmax(0,1fr)_3rem] items-center gap-3">
              <span className="font-semibold">{a.name}</span>
              <div
                role="meter"
                aria-label={a.name}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={m ?? 0}
                aria-valuetext={m === null ? 'nothing saved yet' : `${m} of 100`}
                className="relative h-3 border border-rule"
              >
                {m !== null && m > 0 && (
                  <span
                    className="hatch absolute inset-y-0 left-0 border-r-2 border-ink"
                    style={{ width: `${m}%` }}
                  />
                )}
              </div>
              {onOpen && m !== null ? (
                <span className="text-right">
                  <Num
                    label={`${a.name}: ${m} of 100. Show the tries behind it`}
                    onClick={() => onOpen(a.id)}
                  >
                    {m}
                  </Num>
                </span>
              ) : (
                <span className="text-right font-extrabold tabular-nums" aria-hidden>
                  {m ?? '–'}
                </span>
              )}
            </div>
            {!compact && <span className="text-sm text-muted">{a.target}</span>}
          </li>
        )
      })}
    </ul>
  )
}
