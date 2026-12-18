import { useMemo, useState, type ReactNode } from 'react'
import { MAJOR_KEYS, chordsInScale } from '../../theory/scales'
import { climb, type Inversion, type StringSet } from '../../theory/triads'
import { Disclosure } from '../../ui/Disclosure'
import { Select } from '../../ui/Field'
import { music } from '../../ui/music'
import { INVERSION_NAMES, SET_OPTIONS } from '../../ui/options'
import { Controls } from '../../ui/Page'
import { useNeck } from '../../ui/settings'
import { StepDrill, type Step } from './StepDrill'

/** Drill: climb a key's diatonic triads up one string set in one inversion. */
export function ClimbDrill(props: { header: ReactNode; initialKey?: string; initialSet?: StringSet }) {
  const { header } = props
  const neck = useNeck()
  const [key, setKey] = useState(props.initialKey ?? 'C')
  const [set, setSet] = useState(props.initialSet ?? '4-3-2')
  const [inversion, setInversion] = useState<Inversion>(0)
  const steps = useMemo((): Step[] => {
    const names = chordsInScale(key, 'major')
    return climb({ tonic: key, mode: 'major' }, set, inversion, neck).map((notes, k) => ({
      symbol: names[k]!.symbol,
      number: names[k]!.number,
      notes,
    }))
  }, [key, set, inversion, neck])

  const setup = (
    <Disclosure
      label="Key and strings"
      summary={`${music(key)} major · strings ${set} · ${INVERSION_NAMES[inversion].toLowerCase()}`}
    >
      <Controls>
        <Select
          label="Key"
          value={key}
          options={MAJOR_KEYS.map((k) => [k, music(k)] as const)}
          onChange={setKey}
        />
        <Select label="Strings" value={set} options={SET_OPTIONS} onChange={setSet} />
        <Select
          label="Inversion"
          value={inversion}
          options={INVERSION_NAMES.map((n, i) => [i as Inversion, n] as const)}
          onChange={setInversion}
        />
      </Controls>
    </Disclosure>
  )
  return (
    <StepDrill
      exercise="triads-climb"
      header={header}
      setup={setup}
      steps={steps}
      detail={`${INVERSION_NAMES[inversion]} · strings ${set}`}
      intro={
        steps.length < 7
          ? `Only ${steps.length} of the 7 chords fit on the neck in this inversion. Try another.`
          : `Key of ${music(key)} major, chord by chord up the neck`
      }
    />
  )
}
