import type { ReactNode } from 'react'

/**
 * One quiet line above the neck: the page's caption for it and, on wide screens, how to play it. Label mode and hint
 * level live in the Neck sheet. On a phone the line shows only when there is a caption.
 */
export function BoardBar({ caption }: { caption?: ReactNode }) {
  return (
    <div
      className={`flex items-baseline gap-4 text-sm phone:px-4 phone:pt-2 ${caption ? '' : 'phone:hidden'}`}
    >
      {caption && <p className="min-w-0 flex-1 truncate font-semibold text-ink">{caption}</p>}
      <p className="shrink-0 text-muted phone:hidden">Tap a note to hear it · drag to play a path</p>
    </div>
  )
}
