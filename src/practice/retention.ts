const KEEP_MS = 14 * 24 * 3600 * 1000

/**
 * Which saved takes to delete: unstarred ones older than 14 days, except each drill's first and latest take
 * (the before and after).
 */
export function toDrop(
  takes: { id: number; exercise: string; time: number; starred: boolean }[],
  now: number,
) {
  const ends = new Set<number>()
  for (const exercise of new Set(takes.map((t) => t.exercise))) {
    const mine = takes.filter((t) => t.exercise === exercise).sort((a, b) => a.time - b.time)
    ends.add(mine[0]!.id).add(mine.at(-1)!.id)
  }
  return takes.filter((t) => !t.starred && !ends.has(t.id) && now - t.time > KEEP_MS).map((t) => t.id)
}
