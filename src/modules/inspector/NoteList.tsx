import type { FretNote } from '../../theory/types'
import { DegreeChip } from './DegreeChip'
import { STRING_NAME } from './constants'

/** One voicing or shape as string · fret chips, low string first. */
export function NoteList({ notes }: { notes: FretNote[] }) {
  return (
    <span className="flex flex-wrap gap-2">
      {notes.map((n) => (
        <span key={`${n.string}-${n.fret}`} className="inline-flex items-center gap-1">
          <span className="font-mono text-sm text-muted">
            {STRING_NAME[n.string]}
            {n.fret}
          </span>
          <DegreeChip degree={n.degree} note={n.note} />
        </span>
      ))}
    </span>
  )
}
