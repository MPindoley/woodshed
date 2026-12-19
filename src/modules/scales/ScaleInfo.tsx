import { chordsInScale, scale, type ScaleChord, type ScaleId } from '../../theory/scales'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { FormulaTable } from '../chord-lab/parts'

/** Chords as a row of measures: the number over the chord symbol, barlines between. */
const chordList = (title: string, chords: ScaleChord[]) => (
  <div className="flex flex-col gap-2">
    <h3 className="text-base font-extrabold">{title}</h3>
    {chords.length ? (
      <ol className="flex flex-wrap gap-y-2">
        {chords.map((c) => (
          <li
            key={c.symbol}
            className="flex min-w-14 flex-col items-center border-l border-rule px-3 py-1 last:border-r"
          >
            <span className="text-xl font-extrabold">
              <NumberLabel label={c.number} />
            </span>
            <span className="text-sm text-muted">{music(c.symbol)}</span>
          </li>
        ))}
      </ol>
    ) : (
      <p className="text-base text-muted">None.</p>
    )}
  </div>
)

/** Formula and notes, and the chords built from the scale, in numbers from its root. */
export function ScaleInfo({ root, id }: { root: string; id: ScaleId }) {
  return (
    <section aria-label="Formula" className="flex flex-col gap-5 border-t border-ink pt-3">
      <FormulaTable notes={scale(root, id)} label="Scale tones" />
      <div className="flex flex-wrap gap-x-10 gap-y-4">
        {chordList('Triads inside', chordsInScale(root, id))}
        {chordList('7th chords it fits', chordsInScale(root, id, ['maj7', '7', 'm7', 'm7b5', 'dim7']))}
      </div>
    </section>
  )
}
