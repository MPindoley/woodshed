import { useMemo, useState, type ReactNode } from 'react'
import { parseNashville, realize } from '../../theory/numbers'
import { MAJOR_KEYS } from '../../theory/scales'
import { TRIAD_QUALITIES, type StringSet, type TriadQuality } from '../../theory/triads'
import { voiceLead } from '../../theory/voice-leading'
import { Cross } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Select, TextInput, Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { ChartLabel } from '../../ui/NumberLabel'
import { SET_OPTIONS } from '../../ui/options'
import { Controls } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { TimedSteps } from '../capstone/TimedSteps'
import { BpmControl } from '../rhythm/parts'
import { StepDrill, type Step } from './StepDrill'

const isTriad = (q: string): q is TriadQuality => (TRIAD_QUALITIES as readonly string[]).includes(q)

/** Drill: play a progression on one string set, each chord the closest voicing to the last. */
export function ProgressionDrill({ header }: { header: ReactNode }) {
  const neck = useNeck()
  const [key, setKey] = useState<string>('G')
  const [text, setText] = useState('1 5 6- 4')
  const [set, setSet] = useState<StringSet>('4-3-2')
  const [atTempo, setAtTempo] = useState(false)
  const [bpm, setBpm] = useState(80)
  const { steps, error } = useMemo((): { steps: Step[]; error?: string } => {
    try {
      const chords = realize(parseNashville(text), key)
      if (!chords.length) return { steps: [], error: 'Type at least one chord.' }
      const odd = chords.find((c) => !isTriad(c.quality))
      if (odd)
        return { steps: [], error: `${music(odd.symbol)} is not a triad. Use plain numbers, -, ° or +.` }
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
      {error && (
        <p role="alert" className="flex items-center gap-2 text-lg font-semibold">
          <Cross className="size-4 shrink-0" />
          {error}
        </p>
      )}
      {/* Outside the fold: switching swaps the whole drill, which would close it. */}
      <Toggle label="At tempo: one chord a bar over a click" checked={atTempo} onChange={setAtTempo} />
      <Disclosure
        label="Progression"
        summary={
          <>
            {music(key)} · <ChartLabel text={text} /> · strings {set}
            {atTempo && ` · at ${bpm} bpm`}
          </>
        }
      >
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
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            className="w-72"
          />
          <Select label="Strings" value={set} options={SET_OPTIONS} onChange={setSet} />
        </Controls>
        {atTempo && <BpmControl bpm={bpm} onChange={setBpm} />}
      </Disclosure>
    </>
  )
  if (atTempo)
    return <TimedSteps title="Triad Trainer" steps={steps} bpm={bpm} header={header} setup={setup} />
  return (
    <StepDrill
      exercise="triads-progression"
      header={header}
      setup={setup}
      steps={steps}
      detail={`Strings ${set}`}
      intro={`Key of ${music(key)} · each chord the closest shape to the one before`}
    />
  )
}
