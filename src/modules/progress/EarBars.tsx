import type { Attempt } from '../../data/db'
import { CHROMATIC, INTERVALS } from '../../theory/ear'
import { intervalRole } from '../../theory/intervals'
import { earAccuracy, earLabel, graded, type Tally } from '../../practice/progress'
import { DegreeChip, Marker } from '../../ui/DegreeChip'
import { INTERVAL_STYLE } from '../../ui/interval-colors'
import { music } from '../../ui/music'
import type { Behind } from './BehindSheet'
import { pct } from './format'
import { Num, Reading } from './parts'

/** An interval's degree above a root (m3 → b3), so it wears that interval's color and shape. */
const degreeOf = (short: string) => CHROMATIC[(INTERVALS.find((i) => i.short === short)?.semis ?? 0) % 12]!

/** The weakest label with 5 tries or more, when it is under 80%. */
function weakest(ts: Tally[]) {
  const w = ts.filter((t) => t.tries >= 5).sort((a, b) => a.right / a.tries - b.right / b.tries)[0]
  return w && w.right / w.tries < 0.8 ? w : null
}

function summary(ts: Tally[], what: string) {
  const right = ts.reduce((s, t) => s + t.right, 0)
  const tries = ts.reduce((s, t) => s + t.tries, 0)
  const w = weakest(ts)
  return `${what} ${pct(right / tries)} right over ${tries} tries${w ? `, ${music(w.label)} the weakest at ${pct(w.right / w.tries)}` : ''}`
}

function Bars(props: {
  title: string
  set: 'degrees' | 'intervals'
  tallies: Tally[]
  attempts: Attempt[]
  open: (b: Behind) => void
}) {
  const { title, set, tallies, attempts, open } = props
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold text-muted">{title}</h3>
      <ul className="flex flex-col">
        {tallies.map((t) => {
          const degree = set === 'degrees' ? t.label : degreeOf(t.label)
          const s = INTERVAL_STYLE[intervalRole(degree)]
          const name = set === 'degrees' ? music(t.label) : t.label
          const go = () =>
            open({
              title: `${set === 'degrees' ? 'Degree' : 'Interval'} ${name} by ear`,
              note: `${t.right} of ${t.tries} named right.`,
              attempts: attempts.filter((a) => {
                const e = earLabel(a)
                return graded(a) && e?.set === set && e.label === t.label
              }),
            })
          return (
            <li key={t.label} className="grid grid-cols-[4.5rem_minmax(0,1fr)_9.5rem] items-center gap-3">
              {set === 'degrees' ? (
                <DegreeChip degree={t.label} />
              ) : (
                <span className="inline-flex items-center gap-1.5 font-extrabold" title={s.label}>
                  <Marker degree={degree} />
                  {t.label}
                </span>
              )}
              <div aria-hidden className="relative h-3 border border-rule">
                {t.right > 0 && (
                  <span
                    className="absolute inset-y-0 left-0"
                    style={
                      s.shape === 'ring'
                        ? { width: `${(100 * t.right) / t.tries}%`, border: `2px solid ${s.color}` }
                        : { width: `${(100 * t.right) / t.tries}%`, background: s.color }
                    }
                  />
                )}
              </div>
              <span className="flex items-center justify-end gap-2">
                <Num label={`${name}: ${t.right} of ${t.tries} named right. Show them`} onClick={go}>
                  {t.right} of {t.tries}
                </Num>
                <span className="w-10 text-right text-muted tabular-nums">{pct(t.right / t.tries)}</span>
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Naming by ear, by degree and by interval: right of tried, the bar in that degree's color beside its marker. */
export function EarBars({ attempts, open }: { attempts: Attempt[]; open: (b: Behind) => void }) {
  const { degrees, intervals } = earAccuracy(attempts)
  if (!degrees.length && !intervals.length)
    return <Reading>Name a few degrees over the drone (Ear, Degrees) to start these bars.</Reading>
  return (
    <>
      <Reading>
        {[degrees.length && summary(degrees, 'Degrees'), intervals.length && summary(intervals, 'Intervals')]
          .filter(Boolean)
          .join(' · ')}
        .
      </Reading>
      <div className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
        {degrees.length > 0 && (
          <Bars
            title="By degree, over a drone"
            set="degrees"
            tallies={degrees}
            attempts={attempts}
            open={open}
          />
        )}
        {intervals.length > 0 && (
          <Bars title="By interval" set="intervals" tallies={intervals} attempts={attempts} open={open} />
        )}
      </div>
      <p className="text-sm text-muted">Each figure opens the tries behind it.</p>
    </>
  )
}
