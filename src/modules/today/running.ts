import { useEffect } from 'react'
import { create } from 'zustand'
import type { HintLevel } from '../../ui/settings'

/** What ← and → do right now, for the session's pedal bar (unset: that foot does nothing). */
export interface Pedal {
  left?: string
  right?: string
}

/**
 * A running Today session, for the shell: while `running` it hides the page links, and `hint` is the neck's hint
 * level the routine has set (null: the setting rules), shown locked in the Neck sheet. `pedal` is what the block's
 * drill says its feet do (null: the session falls back to the block's documented actions). Not persisted.
 */
export const useRunning = create<{ running: boolean; hint: HintLevel | null; pedal: Pedal | null }>(() => ({
  running: false,
  hint: null,
  pedal: null,
}))

/** A drill names what ← and → do right now, so the session's pedal bar can say it exactly. */
export function usePedal(left?: string, right?: string) {
  useEffect(() => {
    useRunning.setState({ pedal: { left, right } })
    return () => useRunning.setState({ pedal: null })
  }, [left, right])
}
