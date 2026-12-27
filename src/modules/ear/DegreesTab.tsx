import { useEffect, useState, type ReactNode } from 'react'
import { startDrone } from '../../audio/drone'
import { audio, pluck } from '../../audio/pluck'
import { DEGREE_SETS, degreeNote, homeMidi, type DegreeSetId } from '../../theory/ear'
import { positions } from '../../theory/fretboard'
import type { Degree } from '../../theory/types'
import { Toggle } from '../../ui/Field'
import { music } from '../../ui/music'
import { useNeck } from '../../ui/settings'
import { EarDrill, type EarItem } from './EarDrill'

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!

function degreeItem(
  tonic: string,
  degrees: Degree[],
  neck: ReturnType<typeof useNeck>,
  /** A review card's degree. */
  fixed?: Degree,
  /** The degree asked just before: never the same one twice in a row. */
  last?: string,
): EarItem {
  const degree = fixed ?? pick(degrees.filter((d) => d !== last))
  // Nearest a tritone over home: from home up to the 7.
  const t = degreeNote(tonic, degree, homeMidi(tonic) + 6)
  return {
    item: `${degree} in ${tonic}`,
    answers: degrees.map((d) => ({ id: d, label: d, ...(/^\d$/.test(d) && { key: d }) })),
    answer: degree,
    target: { note: t.note, midi: t.midi },
    play: () => {
      const now = audio().ctx.currentTime + 0.05
      pluck(t.midi, now, 1)
      return now + 1.1
    },
    neck: positions(
      [{ note: t.note, degree }, ...(degree === '1' ? [] : [{ note: tonic, degree: '1' }])],
      neck,
    ),
    reveal: `${degree} (${t.note})`,
  }
}

/** Degrees over a drone on the tonic: name, sing, play. Used on the Ear page and in Today. */
export function DegreesDrill(props: {
  tonic: string
  set: DegreeSetId
  title?: string
  header?: ReactNode
  /** The page's own settings (key, degree set), folded under the drill with the drone; `summary` names them. */
  options?: ReactNode
  summary?: string
  /** A check: see EarDrill. */
  nameOnly?: boolean
  onNext?: () => void
  /** A review card: this degree only, then hand over (named right or not). */
  card?: { degree: Degree; onNext: (named: boolean) => void }
}) {
  const { tonic, set, title = 'Ear', header, options, summary, nameOnly, card } = props
  const neck = useNeck()
  const [drone, setDrone] = useState(true)
  useEffect(() => (drone ? startDrone(homeMidi(tonic) - 12) : undefined), [tonic, drone])
  return (
    <EarDrill
      key={`${tonic}:${set}`}
      title={title}
      exercise={card ? 'review-degree' : 'ear-degree'}
      intro={`Hear it, then name it. 1 to 7 are the notes of the ${music(tonic)} major scale, counted up from ${music(tonic)}.`}
      make={(last) => degreeItem(tonic, DEGREE_SETS[set].degrees, neck, card?.degree, last)}
      nameOnly={nameOnly}
      onNext={card?.onNext ?? props.onNext}
      header={header}
      summary={[summary, `drone ${drone ? 'on' : 'off'}`].filter(Boolean).join(' · ')}
      options={
        <>
          {options}
          <Toggle
            label={`Drone on ${music(tonic)} (use headphones with the mic on)`}
            checked={drone}
            onChange={setDrone}
          />
        </>
      }
    />
  )
}
