import type { ReactNode } from 'react'
import { Fretboard, type FretboardProps } from '../../fretboard/Fretboard'
import type { SpelledNote } from '../../theory/types'
import { Marker } from '../../ui/DegreeChip'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { intervalWords } from './intervalWords'

/** The neck with what it shows written above it (the same words its screen-reader label uses). */
export function CaptionedNeck(props: FretboardProps) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-base font-semibold text-pretty phone:px-4 phone:pt-2">{music(props.label)}</p>
      <Fretboard {...props} />
    </div>
  )
}

/** A folded section: a ruled summary line with a chevron; the contents show when it opens. */
export function Disclosure({ summary, children }: { summary: ReactNode; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-semibold [&::-webkit-details-marker]:hidden">
        <Icon
          name="chevron-right"
          size={18}
          className="shrink-0 motion-safe:transition-transform motion-safe:duration-150 group-open:rotate-90"
        />
        {summary}
      </summary>
      <div className="flex flex-col gap-4 pt-1 pb-3">{children}</div>
    </details>
  )
}

/** A chord's or scale's tones as an aligned table: interval marker, degree, note and the interval in words. */
export function FormulaTable({ notes, label }: { notes: SpelledNote[]; label: string }) {
  return (
    <table aria-label={label} className="w-full max-w-md text-lg tabular-nums">
      <thead>
        <tr className="text-left text-sm text-muted">
          <th scope="col" className="w-9 pb-1">
            <span className="sr-only">Marker</span>
          </th>
          <th scope="col" className="w-20 pb-1 font-semibold">
            Degree
          </th>
          <th scope="col" className="w-20 pb-1 font-semibold">
            Note
          </th>
          <th scope="col" className="pb-1 font-semibold">
            Interval
          </th>
        </tr>
      </thead>
      <tbody>
        {notes.map((n) => (
          <tr key={n.degree} className="border-t border-line">
            <td className="h-10">
              <Marker degree={n.degree} />
            </td>
            <td className="font-extrabold">{music(n.degree)}</td>
            <td className="font-semibold">{music(n.note)}</td>
            <td className="text-muted">{intervalWords(n.degree)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
