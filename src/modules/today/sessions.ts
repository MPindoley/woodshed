import type { PracticeSession } from '../../data/db'
import type { Block } from '../../practice/routine'

/** Today's latest session, when a reload or a closed tab cut it off: its row still names the block it was in. */
export function unfinished(sessions: PracticeSession[], today: string) {
  const last = sessions.filter((s) => s.date === today).sort((a, b) => b.started - a.started)[0]
  return last?.at ? last : undefined
}

/** Where a session starts, or carries on: its block, the seconds that block already ran and the blocks before it. */
export function pickUp(blocks: Block[], from?: PracticeSession) {
  return {
    i: Math.max(
      0,
      blocks.findIndex((b) => b.id === from?.at),
    ),
    banked: from?.blocks.find((b) => b.id === from.at)?.seconds ?? 0,
    played: from?.blocks.filter((b) => b.id !== from.at) ?? [],
  }
}
