import { useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import type { MoveLine } from '../../fretboard/Fretboard'
import type { FretNote } from '../../theory/types'
import { motion } from '../../theory/voice-leading'
import { stringFrets } from '../../theory/voicings'
import { Chip } from '../../ui/Button'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useListen } from '../../ui/useListen'
import { CaptionedNeck } from '../chord-lab/parts'
import { DrillCard } from './DrillCard'
import { useDrill } from './useDrill'

export interface Step {
  symbol: string
  number: string
  notes: FretNote[]
  /** Where to play it, in words, for a run that doesn't show it on the neck (a check). */
  say?: string
}

const signed = (m: number) => (m > 0 ? `+${m}` : `−${-m}`)

/**
 * Walk a list of triads: name the next one, find it near the last, then show it with the moves.
 * Before the answer the board shows where your hand is; after, the new triad with the old one faded.
 */
export function StepDrill(props: {
  /** Saved-attempts id, e.g. 'triads-climb'. */
  exercise: string
  header: ReactNode
  setup: ReactNode
  intro: ReactNode
  /** The line under the prompt: the inversion and strings. */
  detail?: ReactNode
  steps: Step[]
}) {
  const { exercise, header, setup, intro, detail, steps } = props
  const { capo } = useNeck()
  const [i, setI] = useState(0)
  // Start over when the chords change (new key, progression or string set).
  const signature = steps.map((s) => s.symbol + s.notes.map((n) => n.fret).join()).join('|')
  const [seen, setSeen] = useState(signature)
  if (seen !== signature) {
    setSeen(signature)
    setI(0)
  }
  const at = steps.length ? i % steps.length : 0
  const cur = steps[at]
  const prev = at > 0 ? steps[at - 1] : undefined
  const drill = useDrill(
    () => setI((x) => x + 1),
    () => cur && playNotes(cur.notes.map((n) => n.midi)),
    { exercise, item: cur ? `${cur.symbol} ${stringFrets([cur.notes], capo)}` : '' },
  )
  const listen = useListen(cur ? [cur.notes] : [], drill.turn, (cents) => drill.pass({ cents }))
  const m = cur && prev ? motion(prev.notes, cur.notes) : undefined
  const lines: MoveLine[] =
    cur && prev && m
      ? cur.notes.flatMap((to, k) =>
          m.moves[k] ? [{ from: prev.notes[k]!, to, label: signed(m.moves[k]!) }] : [],
        )
      : []
  const shown = drill.revealed

  return (
    <Page
      title="Triad Trainer"
      board={
        <CaptionedNeck
          notes={shown ? (cur?.notes ?? []) : (prev?.notes ?? [])}
          ghosts={shown ? prev?.notes : undefined}
          lines={shown ? lines : undefined}
          rings={cur?.notes.filter((n) => listen.got.includes(n.midi))}
          label={
            !cur
              ? 'No chords'
              : shown
                ? `${cur.symbol} · ${stringFrets([cur.notes], capo)}${prev ? ` · faded: ${prev.symbol}` : ''}`
                : prev
                  ? `Your hand is on ${prev.symbol}`
                  : 'Answer hidden'
          }
        />
      }
    >
      {header}
      {cur && (
        <>
          <div className="flex flex-col gap-3">
            <p className="text-base text-muted">{intro}</p>
            <ol className="grid max-w-xl grid-cols-7 gap-1.5" aria-label="Chords">
              {steps.map((s, k) => (
                <li key={k}>
                  <Chip
                    state={k === at ? 'current' : k < at ? 'done' : 'idle'}
                    onClick={() => setI(k)}
                    className="w-full gap-0.5 px-1 py-1.5"
                  >
                    <span className="text-lg font-extrabold">
                      <NumberLabel label={s.number} />
                    </span>{' '}
                    <span className="text-sm font-normal">{music(s.symbol)}</span>
                    {k < at && <span className="sr-only">, done</span>}
                  </Chip>
                </li>
              ))}
            </ol>
          </div>
          <DrillCard
            drill={drill}
            listen={listen}
            prompt={
              <>
                {music(cur.symbol)}{' '}
                <span className="font-semibold text-muted">
                  <NumberLabel label={cur.number} />
                </span>
              </>
            }
            detail={detail}
            answer={
              <>
                {stringFrets([cur.notes], capo)}
                {m && (
                  <span className="block text-base text-muted">
                    {m.total} semitone{m.total === 1 ? '' : 's'} of motion from {music(prev!.symbol)}
                  </span>
                )}
              </>
            }
          />
        </>
      )}
      {setup}
    </Page>
  )
}
