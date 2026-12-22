import { useCallback, useEffect, useState } from 'react'
import { db, onAttempt, type Attempt, type OwnLick } from '../../data/db'
import { LICKS } from '../../theory/lick-catalog'
import type { Lick } from '../../theory/licks'

/**
 * The catalog plus Matt's own licks (oldest first), and every lick attempt (`loaded` once read), following new ones
 * as they are saved.
 */
export function useLicks() {
  const [own, setOwn] = useState<OwnLick[]>([])
  const [attempts, setAttempts] = useState<Attempt[]>([])
  const [loaded, setLoaded] = useState(false)
  const reload = useCallback(
    () =>
      db.licks
        .orderBy('time')
        .toArray()
        .then(setOwn)
        .catch(() => {}), // no IndexedDB (a private window): the catalog still works
    [],
  )
  useEffect(() => {
    void reload()
    let live = true
    db.attempts
      .where('[exercise+time]')
      .between(['lick-', 0], ['lick-￿', Infinity])
      .toArray()
      .then((a) => live && setAttempts((seen) => [...a, ...seen]))
      .catch(() => {})
      .finally(() => live && setLoaded(true))
    const off = onAttempt((a) => a.exercise.startsWith('lick-') && setAttempts((x) => [...x, a]))
    return () => {
      live = false
      off()
    }
  }, [reload])
  const licks: readonly Lick[] = [...LICKS, ...own]
  return { licks, own, attempts, loaded, reload }
}
