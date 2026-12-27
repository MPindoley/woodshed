import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Note } from 'tonal'
import type { Readout } from '../../practice/take'
import { music } from '../../ui/music'
import { Readout as Big } from '../../ui/Verdict'

const name = (midi: number) => music(Note.fromMidiSharps(midi))

/** The take in numbers: changes landed, strong beats on chord tones, density, range and timing. */
export function ReadoutView({ r, timed }: { r: Readout; timed: boolean }) {
  const ms = r.timingMs === null ? null : Math.round(r.timingMs)
  // [label, value (null: nothing to show), unit, the word shown instead of a missing value]
  const stats: [string, ReactNode, ReactNode?, string?][] = [
    ['Changes landed', r.landed.x, `of ${r.landed.y}`],
    ['Beats 1 and 3 on chord tones', r.strong.chord, `of ${r.strong.of}`],
    ['Notes per bar', r.perBar.toFixed(1)],
    ['Range', r.range && `${name(r.range.low)}–${name(r.range.high)}`, undefined, 'No notes'],
    [
      'Timing',
      ms === null ? null : ms === 0 ? 'on' : Math.abs(ms),
      ms === 0 ? 'the grid' : `ms ${ms !== null && ms < 0 ? 'early' : 'late'}`,
      'Not timed',
    ],
  ]
  return (
    <div className="flex flex-col gap-2">
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-6">
        {stats.map(([label, value, unit, none]) => (
          <div key={label} className="flex flex-col justify-between gap-1 border-t border-line py-2">
            <dt className="text-sm font-semibold text-muted">{label}</dt>
            <dd>
              {value === null ? (
                <span className="text-lg text-muted">{none}</span>
              ) : (
                <Big size="md" value={value} unit={unit} />
              )}
            </dd>
          </div>
        ))}
      </dl>
      {!timed && (
        <p className="text-base text-muted">
          Timing shows once latency is calibrated:{' '}
          <Link
            to="/rhythm?tab=calibrate"
            className="inline-flex min-h-11 items-center font-semibold text-ink underline"
          >
            Calibrate
          </Link>
          .
        </p>
      )}
    </div>
  )
}
