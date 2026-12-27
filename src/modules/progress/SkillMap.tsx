import { AREAS, MIN_TRIES, type Area, type Mastery } from '../../practice/progress'
import { ChartLabel } from '../../ui/NumberLabel'
import { Num } from './parts'

/** A chart inside a target line (1 5 6- 4), drawn as Nashville numbers. */
const CHART = /((?:[1-7]-? )+[1-7]-?)/

/**
 * The seven areas, each with its mastery out of 100 (100 = SPEC's success target): a ruled scale hatched up to the
 * score, with the number beside it, so it never relies on the bar alone. An area with too few tries for a score says
 * how many it has; a dash = nothing saved for it yet. `raw` (the re-entry check) shows what was right instead of a
 * score. `compact` (Today's snapshot) leaves out the target lines. With `onOpen`, each score is a button that opens the
 * tries behind it.
 */
export function SkillMap({
  mastery,
  compact = false,
  raw = false,
  onOpen,
}: {
  mastery: Record<Area, Mastery>
  compact?: boolean
  raw?: boolean
  onOpen?: (area: Area) => void
}) {
  return (
    <ul className={`flex flex-col ${compact ? 'gap-2' : 'gap-4'}`}>
      {AREAS.map((a) => {
        const { score, right, tries } = mastery[a.id]
        const words = !tries
          ? '–'
          : raw
            ? `${right} of ${tries}`
            : (score ?? `Too few tries yet (${tries} of ${MIN_TRIES})`)
        const bar = !raw && score !== null
        return (
          <li key={a.id} className="flex flex-col gap-1">
            <div
              className={`items-center gap-3 ${bar ? 'grid grid-cols-[minmax(8rem,10rem)_minmax(0,1fr)_3rem]' : 'flex justify-between'}`}
            >
              <span className="font-semibold">{a.name}</span>
              {bar && (
                <div
                  role="meter"
                  aria-label={a.name}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={score}
                  aria-valuetext={`${score} of 100`}
                  className="relative h-3 border border-rule"
                >
                  {score > 0 && (
                    <span
                      className="hatch absolute inset-y-0 left-0 border-r-2 border-ink"
                      style={{ width: `${score}%` }}
                    />
                  )}
                </div>
              )}
              <span className="text-right">
                {onOpen && tries ? (
                  <Num
                    label={`${a.name}: ${words}${bar ? ' of 100' : ''}. Show the tries behind it`}
                    onClick={() => onOpen(a.id)}
                  >
                    {words}
                  </Num>
                ) : (
                  <span className="font-extrabold tabular-nums" aria-hidden={bar}>
                    {words}
                  </span>
                )}
              </span>
            </div>
            {!compact && (
              <span className="text-sm text-muted">
                {a.target.split(CHART).map((t, i) =>
                  i % 2 ? (
                    <span key={i} className="whitespace-nowrap">
                      <ChartLabel text={t} />
                    </span>
                  ) : (
                    t
                  ),
                )}
                {a.speed && <span className="block">{a.speed}</span>}
              </span>
            )}
          </li>
        )
      })}
    </ul>
  )
}
