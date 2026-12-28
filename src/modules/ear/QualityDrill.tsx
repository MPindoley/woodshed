import type { ReactNode } from 'react'
import { audio, pluck } from '../../audio/pluck'
import { QUALITIES } from '../../theory/chords'
import { triadPrompt } from '../../theory/ear'
import { positions } from '../../theory/fretboard'
import { TRIAD_QUALITIES } from '../../theory/triads'
import { useNeck } from '../../ui/settings'
import { EarDrill, type EarItem } from './EarDrill'

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!
/** Short enough for four in a row on a phone, so none hides under the neck; the reveal says the whole word. */
const LABELS = { maj: 'Major', min: 'Minor', dim: 'Dim', aug: 'Aug' }

function qualityItem(neck: ReturnType<typeof useNeck>): EarItem {
  // The same one may come twice: with only four, "never the last one" would give a third of the answer away.
  const quality = pick(TRIAD_QUALITIES)
  const { name, formula } = QUALITIES[quality]
  // The intervals' register: the root sits in a comfortable singing range.
  const notes = triadPrompt(quality, 50 + Math.floor(Math.random() * 8))
  const root = notes[0]!
  // Every other one note by note first, then together.
  const broken = Math.random() < 0.5
  return {
    item: `${root.note} ${name}`,
    answers: TRIAD_QUALITIES.map((q) => ({ id: q, label: LABELS[q] })),
    answer: quality,
    target: root,
    asks: 'the root (the triad’s lowest note)',
    play: () => {
      const now = audio().ctx.currentTime + 0.05
      if (broken) notes.forEach((n, i) => pluck(n.midi, now + i * 0.45, 0.45))
      const together = now + (broken ? 1.5 : 0)
      for (const n of notes) pluck(n.midi, together, 1.5)
      return together + 1.6
    },
    neck: positions(
      notes.map(({ note, degree }) => ({ note, degree })),
      neck,
    ),
    reveal: `${root.note} ${name}: ${formula.join(' ')} (${notes.map((n) => n.note).join(' ')})`,
  }
}

/** Triads by ear: hear one, name its quality, then sing and play its root. */
export function QualityDrill(props: {
  header?: ReactNode
  /** A check: see EarDrill. */
  nameOnly?: boolean
  onNext?: () => void
}) {
  const neck = useNeck()
  return (
    <EarDrill
      title="Ear"
      exercise="ear-quality"
      intro="Hear three notes, then name the triad: major, minor, diminished or augmented."
      make={() => qualityItem(neck)}
      {...props}
    />
  )
}
