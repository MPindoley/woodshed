import { median } from '../audio/timing'
import type { Attempt } from '../data/db'
import { accuracy } from './adaptive'
import type { LevelId } from './curriculum'
import { boxClimb, climbGoal, todayRoutine, type Block, type Routine } from './routine'

/** The re-entry check: about 12 minutes on the Session runner, one short block per area, in the week's key. */
export function reentryRoutine(date: string): Routine {
  const { day, level, key, set, decks, solo } = todayRoutine(date, 20)
  const blocks: Block[] = [
    { id: 'tune', title: 'Tune', minutes: 1, goal: 'Tune every string.' },
    { id: 'groove', title: 'Gap click', minutes: 2, goal: 'Keep the time through the silent bars.' },
    { id: 'notes', title: 'Find the note', minutes: 2, goal: 'Find each note as fast as you can.' },
    { id: 'climb', title: 'Triads', minutes: 2, goal: climbGoal(key, set, 0) },
    { id: 'box', minutes: 2, ...boxClimb(key, 1) },
    {
      id: 'ear',
      title: 'Drone degrees',
      minutes: 2,
      goal: `Name, sing and play each degree of ${key} over the drone.`,
    },
    { id: 'vocab', title: 'Sing-match', minutes: 1, goal: 'Hear a phrase and sing it back.' },
  ]
  return {
    day,
    level,
    key,
    set,
    inversion: 0,
    climb: 'triads',
    box: 1,
    earSet: 'major',
    decks,
    goal: 'A short check of each area, then a level to start from.',
    solo,
    groove: 'gap',
    ear: 'degrees',
    blocks,
    learned: [],
  }
}

/** Right answers over graded ones (an unsure try is not a miss), at least 80%. */
const right = (attempts: Attempt[], prefix: string) =>
  (accuracy(attempts.filter((a) => a.exercise.startsWith(prefix) && a.result !== 'unsure')) ?? 0) >= 0.8

/**
 * The level the check suggests: 3 when notes are found 80% right with a median under 3 s and triads are 80%
 * right; 4 when the pentatonic box and the drone degrees are 80% right as well. Never above 4.
 */
export function suggestLevel(attempts: Attempt[]): LevelId {
  const times = attempts.flatMap((a) =>
    a.exercise === 'notes-find' && a.result === 'pass' && a.ms ? [a.ms] : [],
  )
  const two =
    right(attempts, 'notes-find') && times.length > 0 && median(times) < 3000 && right(attempts, 'triads-')
  if (!two) return 1
  return right(attempts, 'scales-box') && right(attempts, 'ear-degree-') ? 3 : 2
}
