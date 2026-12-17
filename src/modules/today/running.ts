import { create } from 'zustand'

/** True while a Today session runs, so the shell can hide its page navigation. Not persisted. */
export const useRunning = create(() => ({ running: false }))
