import { useMemo, useState, type ReactNode } from 'react'
import { playNotes } from '../../audio/pluck'
import { Fretboard, type MoveLine } from '../../fretboard/Fretboard'
import { parseNashville, realize, type RealizedChord } from '../../theory/numbers'
import { MAJOR_KEYS } from '../../theory/scales'
import type { FretNote } from '../../theory/types'
import { leadThrough, motion } from '../../theory/voice-leading'
import { voicings } from '../../theory/voicings'
import { Select } from '../../ui/Field'
import { NumberLabel } from '../../ui/NumberLabel'
import { Controls, Page } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { useKeys } from '../../ui/useKeys'

const SETS = [
  ['4 3 2 1', 'Top four (4 3 2 1)'],
  ['5 4 3 2', 'Middle four (5 4 3 2)'],
  ['6 5 4 3', 'Low four (6 5 4 3)'],
] as const
type SetId = (typeof SETS)[number][0]

const signed = (m: number) => (m > 0 ? `+${m}` : m < 0 ? `−${-m}` : '0')

function lead(text: string, key: string, set: SetId, neck: ReturnType<typeof useNeck>) {
  try {
    const chords = realize(parseNashville(text), key)
    const strings = set.split(' ').map(Number)
    const options = chords.map((c) => voicings(c.root, c.quality, { ...neck, strings, rootInBass: false }))
    const missing = options.findIndex((o) => !o.length)
    if (missing >= 0) return { error: `No ${chords[missing]!.symbol} voicing fits on strings ${set}.` }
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
  const [set, setSet] = useState<SetId>('4 3 2 1')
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
  const chordName = (c: RealizedChord) => `${c.symbol} (${c.number})`

  return (
    <Page
      title="Chord Lab"
      board={
        <Fretboard
          notes={cur ?? []}
          ghosts={prev?.filter((p) => !cur!.some((c) => c.string === p.string && c.fret === p.fret))}
          rings={held}
          lines={lines}
          label={
            cur
              ? `${chordName(chords[i]!)}${prev ? `, moving from ${chordName(chords[i - 1]!)}` : ''}`
              : 'No progression'
          }
        />
      }
    >
      {header}
      <Controls>
        <Select label="Key" value={key} options={MAJOR_KEYS} onChange={setKey} />
        <label className="flex flex-col gap-1 text-sm text-muted">
          Chords in numbers
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setStep(0)
            }}
            className="w-72 rounded-md border border-line bg-bg px-2 py-1.5 text-base text-ink"
            spellCheck={false}
          />
        </label>
        <Select label="Strings" value={set} options={SETS} onChange={setSet} />
      </Controls>
      {result.error ? (
        <p role="alert" className="text-int-root">
          {result.error}
        </p>
      ) : (
        <>
          <ol className="flex flex-wrap gap-2" aria-label="Progression">
            {chords.map((c, k) => (
              <li key={k}>
                <button
                  type="button"
                  aria-current={k === i ? 'step' : undefined}
                  onClick={() => go(k)}
                  className={`flex flex-col items-center rounded-md border px-4 py-2 ${k === i ? 'border-accent' : 'border-line hover:border-muted'}`}
                >
                  <span className="text-xl font-semibold">
                    <NumberLabel label={c.number} />
                  </span>
                  <span className="text-muted">{c.symbol}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="text-lg">
            {m
              ? `${m.total} semitone${m.total === 1 ? '' : 's'} of motion in all. ${
                  held.length
                    ? `Holds still: ${held.map((n) => n.note).join(', ')} (ringed).`
                    : 'Every voice moves.'
                } Faded: the chord before.`
              : 'Space or → steps to the next chord, ← goes back. Each step plays the chord.'}
          </p>
        </>
      )}
    </Page>
  )
}
