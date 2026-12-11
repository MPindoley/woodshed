import { Link } from 'react-router'
import { Note } from 'tonal'
import type { Readout } from '../../practice/take'

const name = (midi: number) => Note.fromMidiSharps(midi)

/** The take in numbers: changes landed, strong beats on chord tones, density, range and timing. */
export function ReadoutView({ r, timed }: { r: Readout; timed: boolean }) {
  const ms = r.timingMs === null ? null : Math.round(r.timingMs)
  const stats: [string, string][] = [
    ['Changes landed', `${r.landed.x} of ${r.landed.y}`],
    ['Beats 1 and 3 on chord tones', `${r.strong.chord} of ${r.strong.of}`],
    ['Notes per bar', r.perBar.toFixed(1)],
    ['Range', r.range ? `${name(r.range.low)}–${name(r.range.high)}` : '–'],
    [
      'Timing',
      ms === null ? '–' : ms === 0 ? 'on the grid' : `${Math.abs(ms)} ms ${ms < 0 ? 'early' : 'late'}`,
    ],
  ]
  return (
    <div className="flex flex-col gap-2">
      <dl className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg border border-line px-3 py-2">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="text-2xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      {!timed && (
        <p className="text-base text-muted">
          Timing shows once latency is calibrated:{' '}
          <Link to="/rhythm?tab=calibrate" className="text-accent underline">
            Calibrate
          </Link>
          .
        </p>
      )}
    </div>
  )
}
