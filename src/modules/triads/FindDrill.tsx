import { useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { QUALITIES } from '../../theory/chords'
import { STRING_SETS, triads, type Inversion, type StringSet, type TriadQuality } from '../../theory/triads'
import { ROOTS, type Root } from '../../ui/constants'
import { Toggle } from '../../ui/Field'
import { INVERSION_NAMES } from '../../ui/options'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { DrillCard } from './DrillCard'
import { useDrill } from './useDrill'

interface Prompt {
  root: Root
  quality: TriadQuality
  inversion: Inversion
  set: StringSet
}

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!
const SETS = Object.keys(STRING_SETS) as StringSet[]

function randomPrompt(withAltered: boolean): Prompt {
  return {
    root: pick(ROOTS),
    quality: pick<TriadQuality>(withAltered ? ['maj', 'min', 'dim', 'aug'] : ['maj', 'min']),
    inversion: pick([0, 1, 2] as const),
    set: pick(SETS),
  }
}

/** Drill: find a named triad and inversion on a string set. */
export function FindDrill({ header }: { header: ReactNode }) {
  const neck = useNeck()
  const [withAltered, setWithAltered] = useState(false)
  const [p, setP] = useState(() => randomPrompt(false))
  const answer = triads(p.root, p.quality, p.inversion, p.set, neck)
  const drill = useDrill(
    () => setP(randomPrompt(withAltered)),
    () => answer[0] && playNotes(answer[0].map((n) => n.midi)),
  )
  const name = `${p.root} ${QUALITIES[p.quality].name}, ${INVERSION_NAMES[p.inversion].toLowerCase()}, strings ${p.set}`
  const bass = answer[0]?.[0]

  return (
    <Page
      title="Triad Trainer"
      board={
        <Fretboard
          notes={drill.revealed ? answer.flat() : []}
          label={drill.revealed ? `Answer: ${name}` : `Find ${name}`}
        />
      }
    >
      {header}
      <Controls>
        <Toggle label="Include diminished and augmented" checked={withAltered} onChange={setWithAltered} />
      </Controls>
      <DrillCard
        drill={drill}
        prompt={name}
        answer={
          bass &&
          `Bass ${bass.note} (the ${bass.degree}) on string ${bass.string}. Frets: ${answer
            .map((v) => v.map((n) => n.fret - neck.capo).join('-'))
            .join(', ')}`
        }
      />
    </Page>
  )
}
