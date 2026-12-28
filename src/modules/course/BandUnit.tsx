import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { STYLES } from '../../audio/styles'
import { CARDS, check as checkCard, type CardId } from '../../practice/cards'
import { checkExercise, unitExercise, unitOf, type UnitId } from '../../practice/course'
import { parseBars } from '../../theory/numbers'
import { music } from '../../ui/music'
import { HintContext, useNeck } from '../../ui/settings'
import { Brief, GradedSteps } from '../capstone/GradedSteps'
import { realizeBars } from '../harmony/store'
import { SoloDrill, type Goal, type SoloCard } from '../solo/SoloDrill'
import { useSolo } from '../solo/store'
import { useRunning } from '../today/running'
import { useHint, useLadder } from '../today/useAdaptive'
import { ClimbDrill } from '../triads/ClimbDrill'
import {
  ALL_PARTS,
  BARS,
  BLUES,
  FROM_70,
  SILENT,
  bluesShells,
  climbShape,
  drawTriads,
  formCheck,
} from './band'
import { FormDrill } from './FormDrill'
import { Tempo } from './Tempo'
import type { UnitProps } from './UnitBlock'

/** The checks' tempos. */
const TRIADS = 60
const FORM = 90
const SOLO = 80
const COMP = 90

/** The units played over a band or in chords: triads (1.2), the 12-bar form (2.2), the solo cards (2.3, 2.5), comping (2.6). */
export function BandUnit(props: UnitProps) {
  switch (props.unit) {
    case '1.2':
      return props.check ? <TriadCheck {...props} /> : <TriadDrill {...props} />
    case '2.2':
      return props.check ? <FormCheck {...props} /> : <FormDrill tonic={props.tonic} />
    case '2.3':
      return <CardUnit key="mix" {...props} card="mix" choruses={2} />
    case '2.5':
      return <CardUnit key="aab" {...props} card="aab" choruses={1} />
    default:
      return props.check ? <CompCheck {...props} /> : <CompDrill {...props} />
  }
}

function CheckBrief({ unit }: { unit: UnitId }) {
  const { title, check } = unitOf(unit)
  return <Brief label="Check" title={title} task={check.task} mic={`${check.mark}.`} unrecorded />
}

/** Climb the key with its hint fade, as Today's own Climb block runs it. */
function TriadDrill({ tonic, day }: UnitProps) {
  const hint = useHint('triads-climb')
  // Shown locked in the Neck sheet, as Session does for its own blocks.
  useEffect(() => {
    useRunning.setState({ hint })
    return () => useRunning.setState({ hint: null })
  }, [hint])
  const { set, inversion } = climbShape(day)
  return (
    <HintContext value={hint}>
      <ClimbDrill header={null} initialKey={tonic} initialSet={set} initialInversion={inversion} />
    </HintContext>
  )
}

function TriadCheck({ unit, tonic, onTake }: UnitProps) {
  const neck = useNeck()
  const [rolls] = useState(() => Array.from({ length: 7 }, () => Math.random()))
  const steps = useMemo(() => drawTriads(tonic, rolls, neck), [tonic, rolls, neck])
  return (
    <GradedSteps
      title={`Check: ${unitOf(unit).title}`}
      steps={steps}
      bpm={TRIADS}
      header={<CheckBrief unit={unit} />}
      exercise={checkExercise(unit)}
      item={`The seven triads of ${tonic}, shapes drawn at random`}
      star
      unrecorded
      onTake={onTake}
    />
  )
}

/** A solo over the 12-bar blues in the week's key, with the Gym's position and labels. */
function OverBlues(
  props: Pick<UnitProps, 'unit' | 'tonic' | 'onTake'> & {
    card: SoloCard
    choruses: number
    bpm: number
    silent?: readonly number[]
    /** The unit's check: the line to play by, and its rule. */
    goal?: Pick<Goal, 'line' | 'check' | 'question'>
    controls?: ReactNode
  },
) {
  const { unit, tonic, goal, choruses } = props
  const { title } = unitOf(unit)
  const s = useSolo()
  const keyOf = useMemo(() => ({ tonic, mode: 'major' as const }), [tonic])
  const bars = useMemo(() => realizeBars(parseBars(BLUES.text), keyOf), [keyOf])
  // A check stopped before its end is no try at it: nobody grades it.
  const check: Goal['check'] = (take, gate) => {
    const [n, all] = [take.bars.length, choruses * BARS]
    return n < all ? { pass: false, short: true, detail: `${n} of ${all} bars` } : goal!.check(take, gate)
  }
  return (
    <SoloDrill
      title={goal ? `Check: ${title}` : title}
      keyOf={keyOf}
      bars={bars}
      band={{ style: STYLES[BLUES.style], bpm: props.bpm, mute: ALL_PARTS, silent: props.silent }}
      card={props.card}
      options={s.options}
      position={s.position}
      reference={s.reference}
      header={goal && <CheckBrief unit={unit} />}
      controls={props.controls}
      onTake={props.onTake}
      // A check waits for →, once its task is read.
      auto={!goal}
      goal={goal && { ...goal, exercise: checkExercise(unit), title, check, unrecorded: true }}
      choruses={choruses}
    />
  )
}

const FORM_LINE =
  'Play chords or lines all the way through. The band drops out for bars 5 to 8: be on beat 1 of bar 9 when it comes back. The take stops by itself after 3 choruses.'

const FormCheck = (props: UnitProps) => (
  <OverBlues
    {...props}
    card="space" // the chord's tones, nothing ringed
    choruses={3}
    bpm={FORM}
    silent={SILENT}
    goal={{ line: FORM_LINE, check: formCheck, question: 'Were you on the 5 chord every time?' }}
  />
)

/** A unit whose drill is a solo card: on the tempo ladder every day, at a fixed tempo in its check. */
function CardUnit({ card, ...props }: UnitProps & { card: CardId; choruses: number }) {
  const options = useSolo((s) => s.options)
  const [bpm, setBpm] = useLadder(`solo-${card}`, FROM_70)
  if (props.check) {
    const line = `${CARDS.find((c) => c.id === card)!.line(options)} The take stops by itself.`
    return (
      <OverBlues
        {...props}
        card={card}
        bpm={SOLO}
        goal={{ line, check: (take) => checkCard(card, options, take) }}
      />
    )
  }
  // Wait for the ladder's tempo: the band starts on mount.
  return bpm === null ? null : (
    <OverBlues {...props} card={card} bpm={bpm} controls={<Tempo bpm={bpm} onChange={setBpm} />} />
  )
}

const SHELLS = 'shell chords, 1 3 b7, strings 6-4-3 and 5-4-3'

function CompDrill({ unit, tonic, onTake }: UnitProps) {
  const neck = useNeck()
  const steps = useMemo(() => bluesShells(tonic, neck), [tonic, neck])
  const [bpm, setBpm] = useLadder(unitExercise(unit), COMP)
  return bpm === null ? null : (
    <GradedSteps
      title={unitOf(unit).title}
      steps={steps}
      bpm={bpm}
      header={
        <p className="max-w-3xl text-lg">
          {music('Shell chords: 1, 3 and b7. ')}
          One strum a bar, left to ring: the mic listens for each chord.
        </p>
      }
      setup={<Tempo bpm={bpm} onChange={setBpm} />}
      auto
      exercise={unitExercise(unit)}
      item={`12-bar blues in ${tonic}, ${SHELLS}`}
      unrecorded
      onTake={onTake}
    />
  )
}

function CompCheck({ unit, tonic, onTake }: UnitProps) {
  const neck = useNeck()
  const steps = useMemo(() => bluesShells(tonic, neck), [tonic, neck])
  return (
    <GradedSteps
      title={`Check: ${unitOf(unit).title}`}
      steps={steps}
      bpm={COMP}
      header={<CheckBrief unit={unit} />}
      exercise={checkExercise(unit)}
      item={`12-bar blues in ${tonic}, ${SHELLS}`}
      star
      unrecorded
      onTake={onTake}
    />
  )
}
