import type { Routine } from '../../practice/routine'

/** Capstone day: the Application block becomes the stage's capstone, and the capstone is the day's goal. */
export function withCapstone(r: Routine): Routine {
  const c = r.capstone
  if (!c) return r
  return {
    ...r,
    goal: `Capstone day: ${c.title}.`,
    blocks: r.blocks.map((b) => (b.id === 'solo' ? { ...b, title: 'Capstone', goal: c.task } : b)),
  }
}
