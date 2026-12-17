import { useState } from 'react'
import { pluck } from '../../audio/pluck'
import { Fretboard } from '../../fretboard/Fretboard'
import { positions } from '../../theory/fretboard'
import { Segmented } from '../../ui/Field'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useListen } from '../../ui/useListen'
import { DrillCard } from '../triads/DrillCard'
import { useDrill } from '../triads/useDrill'

// With no key in play, notes are named with sharps.
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
/** The target the research and the SPEC aim for: name to finger in under 2 seconds. */
const TARGET_MS = 2000

type Where = 'string' | 'anywhere'
interface Prompt {
  note: string
  /** null = any string. */
  string: number | null
}

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!
const randomPrompt = (where: Where, strings: number): Prompt => ({
  note: pick(NAMES),
  string: where === 'string' ? 1 + Math.floor(Math.random() * strings) : null,
})

/**
 * Timed drill: find a named note on one string (or anywhere) in the first 12 frets above the capo.
 * shortcut: the mic hears pitch, not strings, so the same pitch on another string also passes.
 */
export function FindNote({ card }: { card?: Prompt & { onNext: (ok: boolean) => void } }) {
  const neck = useNeck()
  const [where, setWhere] = useState<Where>('string')
  const [p, setP] = useState(() => card ?? randomPrompt('string', neck.tuning.strings.length))
  const [start, setStart] = useState(() => performance.now())
  const answer = positions([{ note: p.note, degree: '1' }], neck).filter(
    (n) => n.fret <= neck.capo + 12 && (p.string === null || n.string === p.string),
  )
  const name = p.string === null ? `${p.note} anywhere` : `${p.note} on string ${p.string}`
  const drill = useDrill(
    (ok) => {
      if (card) return card.onNext(ok)
      setP(randomPrompt(where, neck.tuning.strings.length))
      setStart(performance.now())
    },
    () => answer[0] && pluck(answer[0].midi),
    { exercise: 'notes-find', item: name },
  )
  // Each pitch once: one sounding of it answers the prompt.
  const pitches = [...new Map(answer.map((n) => [n.midi, [n]])).values()]
  const listen = useListen(pitches, drill.turn, (cents) =>
    drill.pass({ cents, ms: performance.now() - start }),
  )
  const ms = drill.micPass?.ms

  return (
    <Page
      title="Find the note"
      board={
        <Fretboard
          notes={drill.revealed ? answer : []}
          rings={answer.filter((n) => listen.got.includes(n.midi))}
          window={[neck.capo, neck.capo + 12]}
          label={drill.revealed ? `Answer: ${name}` : `Find ${name}`}
        />
      }
    >
      {!card && (
        <Controls>
          <Segmented
            label="Where"
            value={where}
            options={[
              ['string', 'On one string'],
              ['anywhere', 'Anywhere'],
            ]}
            onChange={(w) => {
              setWhere(w)
              setP(randomPrompt(w, neck.tuning.strings.length))
              setStart(performance.now())
            }}
          />
        </Controls>
      )}
      <DrillCard
        drill={drill}
        listen={listen}
        playHint={`Play it as soon as you find it. Aim for under ${TARGET_MS / 1000} seconds.`}
        prompt={name}
        answer={
          <>
            {ms !== undefined &&
              `Found in ${(ms / 1000).toFixed(1)} s${ms <= TARGET_MS ? ', under the 2 s target' : ''}. `}
            {answer.length === 1 ? 'Fret' : 'Frets'}{' '}
            {answer
              .map((n) => `${n.fret - neck.capo}${p.string === null ? ` (string ${n.string})` : ''}`)
              .join(', ')}
          </>
        }
      />
    </Page>
  )
}
