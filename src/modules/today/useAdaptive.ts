import { useEffect, useState } from 'react'
import { attemptContext, db, onAttempt, type Attempt } from '../../data/db'
import { hintFor, ladder, startTempo } from '../../practice/adaptive'
import type { HintLevel } from '../../ui/settings'

/** Every saved attempt of exercises starting with `prefix`, oldest first. */
async function past(prefix: string) {
  const all = await db.attempts
    .where('[exercise+time]')
    .between([prefix, 0], [`${prefix}￿`, Infinity])
    .toArray()
  return all.sort((a, b) => a.time - b.time)
}

/**
 * The tempo ladder for a drill whose attempts start with `prefix`: where today starts (from the saved history),
 * then each attempt saved while it runs moves it. Null while loading. `set` is a tempo picked by hand; the
 * ladder carries on from there.
 */
export function useLadder(prefix: string, target: number) {
  const [state, setState] = useState<{ start: number; reps: Attempt[] } | null>(null)
  useEffect(() => {
    let live = true
    const begin = (start: number) => live && setState((s) => s ?? { start, reps: [] })
    past(prefix)
      .then((a) => begin(startTempo(a, target)))
      .catch(() => begin(Math.round(target * 0.6))) // no IndexedDB: the ladder still runs for the session
    const off = onAttempt(
      (a) => a.exercise.startsWith(prefix) && setState((s) => s && { ...s, reps: [...s.reps, a] }),
    )
    return () => {
      live = false
      off()
    }
  }, [prefix, target])
  const bpm = state && ladder(state.start, state.reps)
  const set = (start: number) => setState({ start, reps: [] })
  return [bpm, set] as const
}

/**
 * Today's hint fade for one drill (null: none): the neck's level from the drill's saved attempts, following each
 * new one, and stamped on the attempts saved meanwhile. Null while loading.
 */
export function useHint(exercise: string | null) {
  const [got, setGot] = useState<{ exercise: string; attempts: Attempt[] } | null>(null)
  useEffect(() => {
    if (!exercise) return
    let live = true
    const mine = (a: Attempt[]) =>
      live && setGot({ exercise, attempts: a.filter((t) => t.exercise === exercise) })
    past(exercise)
      .then(mine)
      .catch(() => mine([]))
    const off = onAttempt(
      (a) =>
        a.exercise === exercise &&
        setGot((g) => (g?.exercise === exercise ? { exercise, attempts: [...g.attempts, a] } : g)),
    )
    return () => {
      live = false
      off()
    }
  }, [exercise])
  const level: HintLevel | null = exercise && got?.exercise === exercise ? hintFor(got.attempts) : null
  useEffect(() => {
    if (!level) return
    attemptContext.hint = level
    return () => void delete attemptContext.hint
  }, [level])
  return level
}
