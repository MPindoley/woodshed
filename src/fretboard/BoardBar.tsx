import type { ReactNode } from 'react'
import type { HintLevel, LabelMode } from '../ui/settings'

const LABEL_WORDS: Record<LabelMode, string> = {
  notes: 'Notes',
  degrees: 'Degrees',
  intervals: 'Intervals',
  fingers: 'Fingers',
  none: 'No labels',
}
const HINT_WORDS: Record<HintLevel, string> = { full: '', dots: 'dots', ghost: 'ghosted', hidden: 'hidden' }

/**
 * One quiet line above the neck: the page's caption, what the neck shows ("Degrees · dots"), and on wide screens how
 * to play it. Label mode and hint level are set in the Neck sheet (or by Today's routine).
 */
export function BoardBar(props: { caption?: ReactNode; labels: LabelMode; hint: HintLevel }) {
  const { caption, labels, hint } = props
  const shows = [LABEL_WORDS[labels], HINT_WORDS[hint]].filter(Boolean).join(' · ')
  return (
    // A short landscape phone keeps its height for the drill: only a page's own caption shows there.
    <div
      className={`flex items-baseline gap-x-4 text-sm phone:px-4 phone:pt-2 ${caption ? '' : 'short:hidden'}`}
    >
      {caption && <p className="min-w-0 truncate font-semibold text-ink">{caption}</p>}
      <p className="shrink-0 text-muted short:hidden">{shows}</p>
      <p className="ml-auto shrink-0 text-muted phone:hidden">Tap a note to hear it · drag to play a path</p>
    </div>
  )
}
