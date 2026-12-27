import type { ReactNode } from 'react'
import { audio, pluck } from '../../audio/pluck'
import { INTERVALS, intervalPrompt, type IntervalId } from '../../theory/ear'
import { positions } from '../../theory/fretboard'
import { intervalToDegree } from '../../theory/intervals'
import { useNeck } from '../../ui/settings'
import { EarDrill, type EarItem } from './EarDrill'
import { useEar, type Direction } from './store'

const pick = <T,>(xs: readonly T[]): T => xs[Math.floor(Math.random() * xs.length)]!
const BASIC: IntervalId[] = ['2M', '3m', '3M', '4P', '5P', '8P']
const WORDS = { up: 'up', down: 'down', harmonic: 'together' }

function intervalItem(
  ids: IntervalId[],
  direction: Direction,
  neck: ReturnType<typeof useNeck>,
  /** The interval asked just before: never the same one twice in a row. */
  last?: string,
): EarItem {
  const id = pick(ids.filter((i) => i !== last))
  const dir = direction === 'mixed' ? pick(['up', 'down', 'harmonic'] as const) : direction
  // Roots chosen so both notes sit in a comfortable singing range.
  const root = (dir === 'down' ? 60 : 50) + Math.floor(Math.random() * 8)
  const { from, to } = intervalPrompt(id, dir === 'down' ? 'down' : 'up', root)
  const info = INTERVALS.find((i) => i.id === id)!
  const [low, high] = dir === 'down' ? [to, from] : [from, to]
  return {
    item: `${info.short} ${WORDS[dir]}`,
    answers: ids.map((i) => ({ id: i, label: INTERVALS.find((x) => x.id === i)!.short })),
    answer: id,
    target: to,
    asks: dir === 'harmonic' ? 'the top note' : 'the second note',
    play: () => {
      const now = audio().ctx.currentTime + 0.05
      if (dir === 'harmonic') {
        pluck(from.midi, now, 1.2)
        pluck(to.midi, now, 1.2)
        return now + 1.3
      }
      pluck(from.midi, now, 0.6)
      pluck(to.midi, now + 0.7, 0.6)
      return now + 1.4
    },
    neck: positions(
      [
        { note: low.note, degree: '1' },
        { note: high.note, degree: intervalToDegree(id).replace(/^8$/, '1') },
      ],
      neck,
    ),
    reveal: `${info.name} ${WORDS[dir]}: ${from.note} to ${to.note}`,
  }
}

/** Intervals: hear two notes, name the interval, then sing and play the second one. */
export function IntervalsTab(props: {
  header: ReactNode
  /** Settings folded under the drill; `summary` names them. */
  options?: ReactNode
  summary?: string
}) {
  const neck = useNeck()
  const { intervals, direction } = useEar()
  const ids = intervals === 'basic' ? BASIC : INTERVALS.map((i) => i.id)
  return (
    <EarDrill
      key={`${intervals}:${direction}`}
      title="Ear"
      exercise="ear-interval"
      intro="Hear two notes, then name the interval between them."
      make={(last) => intervalItem(ids, direction, neck, last)}
      {...props}
    />
  )
}
