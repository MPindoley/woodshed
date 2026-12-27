import { useMemo, useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import type { MoveLine } from '../../fretboard/Fretboard'
import { parseNashville, realize, type RealizedChord } from '../../theory/numbers'
import { MAJOR_KEYS } from '../../theory/scales'
import type { FretNote } from '../../theory/types'
import { leadThrough, motion } from '../../theory/voice-leading'
import { voicings } from '../../theory/voicings'
import { Actions, Button, Chip, Cross } from '../../ui/Button'
import { Panel, Select, TextInput } from '../../ui/Field'
import { music } from '../../ui/music'
import { NumberLabel } from '../../ui/NumberLabel'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'
import { CaptionedNeck } from './parts'

const SETS = [
  ['4-3-2-1', 'Top four (4-3-2-1)'],
  ['5-4-3-2', 'Middle four (5-4-3-2)'],
  ['6-5-4-3', 'Low four (6-5-4-3)'],
] as const
type SetId = (typeof SETS)[number][0]

const signed = (m: number) => (m > 0 ? `+${m}` : m < 0 ? `−${-m}` : '0')

function lead(text: string, key: string, set: SetId, neck: ReturnType<typeof useNeck>) {
  try {
    const chords = realize(parseNashville(text), key)
    const strings = set.split('-').map(Number)
    const options = chords.map((c) => voicings(c.root, c.quality, { ...neck, strings, rootInBass: false }))
    const missing = options.findIndex((o) => !o.length)
    if (missing >= 0) return { error: `No ${music(chords[missing]!.symbol)} voicing fits on strings ${set}.` }
    if (!chords.length) return { error: 'Type at least one chord.' }
    return { chords, path: leadThrough(options.map((o) => o.map((v) => v.notes))) }
  } catch (e) {
    return { error: (e as Error).message }
  }
}

/** Step through a progression on one string set; lines show how far each voice moves. */
export function VoiceLeadingTab({ header }: { header: ReactNode }) {
  const neck = useNeck()
  const [key, setKey] = useState<string>('C')
  const [text, setText] = useState('2-7 57 1maj7')
  const [set, setSet] = useState<SetId>('4-3-2-1')
  const [step, setStep] = useState(0)
  const result = useMemo(() => lead(text, key, set, neck), [text, key, set, neck])
  const path: FretNote[][] = result.path ?? []
  const chords: RealizedChord[] = result.chords ?? []
  const i = path.length ? step % path.length : 0
  const cur = path[i]
  const prev = i > 0 ? path[i - 1] : undefined
  const m = cur && prev ? motion(prev, cur) : undefined

  const go = (to: number) => {
    if (!path.length) return
    const next = (to + path.length) % path.length
    setStep(next)
    playNotes(path[next]!.map((n) => n.midi))
  }
  useKeys({ ' ': () => go(i + 1), ArrowRight: () => go(i + 1), ArrowLeft: () => go(i - 1) })

  const lines: MoveLine[] =
    cur && prev && m
      ? cur.flatMap((to, k) => (m.moves[k] ? [{ from: prev[k]!, to, label: signed(m.moves[k]!) }] : []))
      : []
  const held = cur && m ? cur.filter((_, k) => m.moves[k] === 0) : []
  const chordName = (c: RealizedChord) => (
    <>
      {music(c.symbol)} (<NumberLabel label={c.number} />)
    </>
  )

  return (
    <Page
      title="Chord Lab"
      board={
        <CaptionedNeck
          notes={cur ?? []}
          ghosts={prev?.filter((p) => !cur!.some((c) => c.string === p.string && c.fret === p.fret))}
          rings={held}
          lines={lines}
          label={
            cur
              ? `${chords[i]!.symbol} on strings ${set}${prev ? ` · faded: ${chords[i - 1]!.symbol}` : ''}`
              : 'No progression'
          }
          caption={
            cur && (
              <>
                {chordName(chords[i]!)} on strings {set}
                {prev && <> · faded: {chordName(chords[i - 1]!)}</>}
              </>
            )
          }
        />
      }
    >
      {header}
      {result.error ? (
        <p role="alert" className="flex items-center gap-2 text-lg font-semibold">
          <Cross className="size-4 shrink-0" />
          {result.error}
        </p>
      ) : (
        <section aria-label="Progression" className="flex flex-col gap-4">
          <ol className="flex flex-wrap gap-2" aria-label="Chords">
            {chords.map((c, k) => (
              <li key={k}>
                <Chip state={k === i ? 'current' : 'idle'} onClick={() => go(k)} className="min-w-16 py-2">
                  <span className="text-xl font-extrabold">
                    <NumberLabel label={c.number} />
                  </span>
                  <span className="font-normal text-muted">{music(c.symbol)}</span>
                </Chip>
              </li>
            ))}
          </ol>
          <Actions>
            <Button size="lg" kbd="ArrowLeft" onClick={() => go(i - 1)}>
              Back
            </Button>
            <Button size="lg" variant="primary" kbd="ArrowRight" onClick={() => go(i + 1)}>
              Next chord
            </Button>
          </Actions>
          {cur && prev && m ? (
            <div className="flex flex-col gap-2">
              <table className="w-full max-w-md text-lg tabular-nums" aria-label="How each voice moves">
                <thead>
                  <tr className="text-left text-sm text-muted">
                    <th scope="col" className="pb-1 font-semibold">
                      String
                    </th>
                    <th scope="col" className="pb-1 font-semibold">
                      From
                    </th>
                    <th scope="col" className="pb-1 font-semibold">
                      To
                    </th>
                    <th scope="col" className="pb-1 text-right font-semibold">
                      Move
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {cur.map((to, k) => (
                    <tr key={to.string} className="border-t border-line">
                      <td className="h-10 font-semibold">{to.string}</td>
                      <td className="text-muted">{music(prev[k]!.note)}</td>
                      <td className="font-semibold">{music(to.note)}</td>
                      <td className="text-right font-extrabold">
                        {m.moves[k] ? signed(m.moves[k]!) : <span className="font-semibold">holds</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-lg">
                <span className="font-extrabold">
                  {m.total} semitone{m.total === 1 ? '' : 's'}
                </span>{' '}
                of motion in all.{' '}
                {held.length
                  ? `${music(held.map((n) => n.note).join(', '))} ${held.length === 1 ? 'holds' : 'hold'} still (ringed).`
                  : 'Every voice moves.'}
              </p>
            </div>
          ) : (
            <p className="text-lg text-muted">
              Each step plays the chord. The lines on the neck show how far each voice moves.
            </p>
          )}
        </section>
      )}
      <Panel title="Progression">
        <Controls>
          <Select
            label="Key"
            value={key}
            options={MAJOR_KEYS.map((k) => [k, music(k)] as const)}
            onChange={setKey}
          />
          <TextInput
            label="Chords in numbers"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setStep(0)
            }}
            className="w-72"
            spellCheck={false}
          />
          <Select label="Strings" value={set} options={SETS} onChange={setSet} />
        </Controls>
      </Panel>
    </Page>
  )
}
