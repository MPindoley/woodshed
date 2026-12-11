import { useEffect, useState, type ReactNode } from 'react'
import { startDrone } from '../../audio/drone'
import { audio, pluck } from '../../audio/pluck'
import { CHROMATIC, DEGREE_SETS, degreeNote, homeMidi, type DegreeSetId } from '../../theory/ear'
import { positions } from '../../theory/fretboard'
import type { Degree } from '../../theory/types'
import { useNeck } from '../../ui/settings'
import { EarDrill, type EarItem } from './EarDrill'

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!

function degreeItem(
  tonic: string,
  degrees: Degree[],
  neck: ReturnType<typeof useNeck>,
  fixed?: Degree,
): EarItem {
  const degree = fixed ?? pick(degrees)
  const home = homeMidi(tonic)
  const t = degreeNote(tonic, degree, home + CHROMATIC.indexOf(degree))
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
  /** A review card: this degree only, then hand over (named right or not). */
  card?: { degree: Degree; onNext: (named: boolean) => void }
}) {
  const { tonic, set, title = 'Ear', header, card } = props
  const neck = useNeck()
  const [drone, setDrone] = useState(true)
  useEffect(() => (drone ? startDrone(homeMidi(tonic) - 12) : undefined), [tonic, drone])
  return (
    <EarDrill
      key={`${tonic}:${set}`}
      title={title}
      exercise={card ? 'review-degree' : 'ear-degree'}
      make={() => degreeItem(tonic, DEGREE_SETS[set].degrees, neck, card?.degree)}
      onNext={card?.onNext}
      header={
        <>
          {header}
          <label className="flex items-center gap-2 text-base">
            <input
              type="checkbox"
              className="size-5 accent-[var(--color-accent)]"
              checked={drone}
              onChange={(e) => setDrone(e.target.checked)}
            />
            Drone on {tonic} (use headphones if the mic is on)
          </label>
        </>
      }
    />
  )
}
