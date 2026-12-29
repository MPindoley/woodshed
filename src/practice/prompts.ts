// The day's prompt for the Composition Pad: one 4-bar phrase to write, with one limit.
import type { StyleId } from '../audio/styles'
import type { Key } from '../theory/types'

export interface Prompt {
  /** "4 bars over 1 5 6- 4. Start on the 3 and leave bar 4 empty." */
  text: string
  key: Key
  /** The chords it is written over, as a chart from the key's own tonic. */
  chart: string
  style: StyleId
}

/** The prompt of a day (`YYYY-MM-DD`) at a course level: the same all day, another tomorrow. */
export const promptOf = (date: string, level: number): Prompt => ({
  text: `4 bars (${date}, level ${level})`,
  key: { tonic: 'C', mode: 'major' },
  chart: '1 5 6- 4',
  style: 'pop',
})
