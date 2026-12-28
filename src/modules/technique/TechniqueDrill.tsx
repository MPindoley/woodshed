import type { ReactNode } from 'react'
import type { TechniqueId } from '../../practice/vocab'
import { ClickDrill } from './ClickDrill'
import { GlideDrill, VibratoDrill } from './PitchDrills'
import { SequenceDrill } from './SequenceDrill'
import { useWeekKey } from './useGrade'

/**
 * One Technique Lab drill, for the page and for Today's Vocabulary block: its notes in the week's key, the mic's
 * check, and the grade (→ Got it, ← Hear it then Missed). `onDone` hears each grade; without it the drill resets for
 * another try.
 */
export function TechniqueDrill({
  id,
  onDone,
  nav,
  brief,
}: {
  id: TechniqueId
  onDone?: (ok: boolean) => void
  nav?: ReactNode
  brief?: boolean
}) {
  const props = { id, tonic: useWeekKey(), onDone, nav, brief }
  switch (id) {
    case 'bend':
    case 'slide':
      return <GlideDrill key={id} {...props} />
    case 'vibrato':
      return <VibratoDrill {...props} />
    case 'travis':
    case 'percussion':
    case 'mute':
      return <ClickDrill key={id} {...props} />
    default:
      return <SequenceDrill key={id} {...props} />
  }
}
