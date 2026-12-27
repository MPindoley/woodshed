import { useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { QUALITIES } from '../../theory/chords'
import { STRING_SETS, triads, type Inversion, type StringSet, type TriadQuality } from '../../theory/triads'
import { stringFrets } from '../../theory/voicings'
import { ROOTS, rootFor } from '../../ui/constants'
import { Disclosure } from '../../ui/Disclosure'
import { Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { INVERSION_NAMES } from '../../ui/options'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useListen } from '../../ui/useListen'
import { CaptionedNeck } from '../chord-lab/parts'
import { DrillCard } from './DrillCard'
import { useDrill } from './useDrill'

interface Prompt {
  root: string
  quality: TriadQuality
  inversion: Inversion
  set: StringSet
}

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!
const SETS = Object.keys(STRING_SETS) as StringSet[]

function randomPrompt(withAltered: boolean): Prompt {
  const quality = pick<TriadQuality>(withAltered ? ['maj', 'min', 'dim', 'aug'] : ['maj', 'min'])
  return {
    root: rootFor(pick(ROOTS), QUALITIES[quality].formula),
    quality,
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
  const name = `${p.root} ${QUALITIES[p.quality].name}, ${INVERSION_NAMES[p.inversion].toLowerCase()}, strings ${p.set}`
  const drill = useDrill(
    () => setP(randomPrompt(withAltered)),
    () => answer[0] && playNotes(answer[0].map((n) => n.midi)),
    { exercise: 'triads-find', item: name },
  )
  // Any position of the triad on the set answers it.
  const listen = useListen(answer, drill.turn, (cents) => drill.pass({ cents }))
  const bass = answer[0]?.[0]

  return (
    <Page
      title="Triad Trainer"
      board={
        <CaptionedNeck
          notes={drill.revealed ? answer.flat() : []}
          rings={answer.flat().filter((n) => listen.got.includes(n.midi))}
          reveal
          label={drill.revealed ? `Answer: ${name}` : 'Answer hidden'}
        />
      }
    >
      {header}
      <DrillCard
        drill={drill}
        listen={listen}
        prompt={`${music(p.root)} ${QUALITIES[p.quality].name}`}
        detail={`${INVERSION_NAMES[p.inversion]} · strings ${p.set}`}
        answer={
          bass && (
            <>
              {stringFrets(answer, neck.capo)}
              <span className="block text-base text-muted">
                Bass {music(bass.note)} (the {music(bass.degree)}) on string {bass.string}
              </span>
            </>
          )
        }
      />
      <Disclosure summary={withAltered ? 'with diminished and augmented' : 'major and minor'}>
        <Toggle label="Include diminished and augmented" checked={withAltered} onChange={setWithAltered} />
      </Disclosure>
    </Page>
  )
}
