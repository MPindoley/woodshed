import { chordsInScale, scale, type ScaleChord, type ScaleId } from '../../theory/scales'
import { DegreeChip } from '../../ui/DegreeChip'
import { NumberLabel } from '../../ui/NumberLabel'

const chordList = (title: string, chords: ScaleChord[]) => (
  <div className="flex flex-col gap-2">
    <h2 className="font-semibold">{title}</h2>
    {chords.length ? (
      <ul className="flex flex-wrap gap-2">
        {chords.map((c) => (
          <li key={c.symbol} className="flex flex-col items-center rounded-md border border-line px-3 py-1.5">
            <span className="text-lg">
              <NumberLabel label={c.number} />
            </span>
            <span className="text-sm text-muted">{c.symbol}</span>
          </li>
        ))}
      </ul>
    ) : (
      <p className="text-muted">None.</p>
    )}
  </div>
)

/** Formula, notes, and the chords built from the scale, in numbers from its root. */
export function ScaleInfo({ root, id }: { root: string; id: ScaleId }) {
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-wrap gap-2" aria-label="Formula">
        {scale(root, id).map((n) => (
          <li key={n.degree}>
            <DegreeChip degree={n.degree} note={n.note} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        {chordList('Triads inside', chordsInScale(root, id))}
        {chordList('7th chords it fits', chordsInScale(root, id, ['maj7', '7', 'm7', 'm7b5', 'dim7']))}
      </div>
    </div>
  )
}
