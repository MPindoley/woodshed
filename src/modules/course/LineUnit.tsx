import { useEffect, useState } from 'react'
import { db, onAttempt } from '../../data/db'
import { unitExercise } from '../../practice/course'
import { useNeck } from '../../ui/settings'
import { LineDrill } from './LineDrill'
import { isLineUnit } from './lines'
import type { UnitProps } from './UnitBlock'

/** How many clean tries of a drill are saved, following each new one; null while loading. */
function useClean(exercise: string) {
  const [clean, setClean] = useState<number | null>(null)
  useEffect(() => {
    let live = true
    const begin = (n: number) => live && setClean((c) => c ?? n)
    db.attempts
      .where('[exercise+time]')
      .between([exercise, 0], [exercise, Infinity])
      .filter((a) => a.result === 'pass')
      .count()
      .then(begin)
      .catch(() => begin(0)) // no IndexedDB: it counts this visit's
    const off = onAttempt(
      (a) => a.exercise === exercise && a.result === 'pass' && setClean((c) => (c === null ? c : c + 1)),
    )
    return () => {
      live = false
      off()
    }
  }, [exercise])
  return clean
}

/** The units played as a written line over the click: scale runs, rhythms, reading, the first study. */
export function LineUnit({ unit, ...props }: UnitProps) {
  const clean = useClean(unitExercise(unit))
  const { capo, frets } = useNeck()
  if (clean === null || !isLineUnit(unit)) return null
  // A line is fingered above the capo: moving it draws the line again.
  return <LineDrill key={`${capo} ${frets}`} {...props} unit={unit} clean={clean} />
}
