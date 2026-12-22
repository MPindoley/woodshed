import { createContext } from 'react'

/** True inside a running session block: the pedal bar holds the screen's one primary, so a drill's is outlined. */
export const PedalOwnsPrimary = createContext(false)
