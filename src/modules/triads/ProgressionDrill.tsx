import { useMemo, useState, type ReactNode } from 'react'
import { parseNashville, realize } from '../../theory/numbers'
import { MAJOR_KEYS } from '../../theory/scales'
import { TRIAD_QUALITIES, type StringSet, type TriadQuality } from '../../theory/triads'
import { voiceLead } from '../../theory/voice-leading'
import { Select } from '../../ui/Field'
import { SET_OPTIONS } from '../../ui/options'
import { Controls } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { StepDrill, type Step } from './StepDrill'

const isTriad = (q: string): q is TriadQuality => (TRIAD_QUALITIES as readonly string[]).includes(q)

/** Drill: play a progression on one string set, each chord the closest voicing to the last. */
export function ProgressionDrill({ header }: { header: ReactNode }) {
  const neck = useNeck()
  const [key, setKey] = useState<string>('G')
  const [text, setText] = useState('1 5 6- 4')
  const [set, setSet] = useState<StringSet>('2-3-4')
  const { steps, error } = useMemo((): { steps: Step[]; error?: string } => {
    try {
      const chords = realize(parseNashville(text), key)
      if (!chords.length) return { steps: [], error: 'Type at least one chord.' }
      const odd = chords.find((c) => !isTriad(c.quality))
      if (odd) return { steps: [], error: `${odd.symbol} is not a triad. Use plain numbers, -, ° or +.` }
      const path = voiceLead(
        chords.map((c) => ({ root: c.root, quality: c.quality as TriadQuality })),
        set,
        undefined,
        neck,
      )
      return { steps: chords.map((c, k) => ({ symbol: c.symbol, number: c.number, notes: path[k]! })) }
    } catch (e) {
      return { steps: [], error: (e as Error).message }
    }
  }, [text, key, set, neck])

  const setup = (
    <>
      <Controls>
        <Select label="Key" value={key} options={MAJOR_KEYS} onChange={setKey} />
        <label className="flex flex-col gap-1 text-sm text-muted">
          Chords in numbers
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="w-72 rounded-md border border-line bg-bg px-2 py-1.5 text-base text-ink"
          />
        </label>
        <Select label="Strings" value={set} options={SET_OPTIONS} onChange={setSet} />
      </Controls>
      {error && (
        <p role="alert" className="text-int-root">
          {error}
        </p>
      )}
    </>
  )
  return (
    <StepDrill
      exercise="triads-progression"
      header={header}
      setup={setup}
      steps={steps}
      intro={`Play each chord on strings ${set} with the least movement from the one before.`}
    />
  )
}
