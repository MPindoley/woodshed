import { useMemo } from 'react'
import { playNotes } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { QUALITIES, chord, type QualityId } from '../../theory/chords'
import { positions } from '../../theory/fretboard'
import { music } from '../../ui/music'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { DrillCard } from '../triads/DrillCard'
import { useDrill } from '../triads/useDrill'

/** A chord-formula card: spell the chord in degrees and notes; ← shows it (and plays it), → got it. */
export function FormulaCard(props: { root: string; quality: QualityId; onNext: (ok: boolean) => void }) {
  const neck = useNeck()
  const c = useMemo(() => chord(props.root, props.quality), [props.root, props.quality])
  const shown = positions(c.notes, neck).filter((n) => n.fret <= neck.capo + 4)
  const midis = [...new Set(shown.map((n) => n.midi))].sort((a, b) => a - b)
  const drill = useDrill(props.onNext, () => playNotes(midis, 0.08), {
    exercise: 'review-formula',
    item: c.symbol,
  })
  return (
    <Page
      title="Review"
      board={
        <Fretboard
          notes={drill.revealed ? shown : []}
          window={[neck.capo, neck.capo + 4]}
          label={music(
            drill.revealed ? `${c.symbol}: ${c.notes.map((n) => n.note).join(' ')}` : `Spell ${c.symbol}`,
          )}
        />
      }
    >
      <DrillCard
        drill={drill}
        tally={false}
        hint="Name its notes, then show the answer."
        prompt={`Spell ${music(c.symbol)} (${QUALITIES[props.quality].name})`}
        answer={music(`${c.notes.map((n) => n.degree).join(' ')} · ${c.notes.map((n) => n.note).join(' ')}`)}
      />
    </Page>
  )
}
