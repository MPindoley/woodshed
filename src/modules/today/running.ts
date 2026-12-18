import { create } from 'zustand'
import type { HintLevel } from '../../ui/settings'

/**
 * A running Today session, for the shell: while `running` it hides the page links, and `hint` is the neck's hint
 * level the routine has set (null: the setting rules), shown locked in the Neck sheet. Not persisted.
 */
export const useRunning = create<{ running: boolean; hint: HintLevel | null }>(() => ({
  running: false,
  hint: null,
}))
