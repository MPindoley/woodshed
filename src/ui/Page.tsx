import type { ReactNode } from 'react'

/**
 * Module layout: controls and reading above, the fretboard full width along the bottom. On a phone the page
 * scrolls as a whole and the board sticks to the bottom, above the tab bar; the header shows the title.
 */
export function Page({ title, board, children }: { title: string; board?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col phone:h-auto phone:min-h-[calc(100dvh-3rem-var(--nav-h))]">
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5 phone:overflow-visible phone:px-4 phone:py-3">
        <h1 className="mb-4 text-2xl font-semibold phone:sr-only">{title}</h1>
        <div className="flex flex-col gap-5 phone:gap-4">{children}</div>
      </div>
      {board && (
        <div className="border-t border-line bg-panel px-4 pt-3 pb-4 phone:sticky phone:bottom-[var(--nav-h)] phone:z-10 phone:px-2 phone:pt-2 phone:pb-2">
          {board}
        </div>
      )}
    </div>
  )
}

/** A row of controls that wraps on narrow screens. */
export function Controls({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-x-5 gap-y-3">{children}</div>
}
