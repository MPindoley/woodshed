import type { ReactNode } from 'react'

/**
 * Module layout: the task and its reading above, the fretboard full width along the bottom. The cover band in the
 * shell shows the title; the heading here is for screen readers. On a phone the page scrolls as a whole and the
 * board sticks to the bottom, above the tab bar; on a short (landscape) screen it would cover the task, so there
 * it scrolls with the page.
 */
export function Page({
  title,
  board,
  beside,
  children,
}: {
  title: string
  board?: ReactNode
  /** On a short screen the board sits beside the task, not under the fold (a lesson, read with a pedal). */
  beside?: boolean
  children: ReactNode
}) {
  return (
    <div
      className={`flex h-full flex-col phone:h-auto phone:min-h-[calc(100dvh-3.5rem-var(--nav-h))] ${beside && board ? 'short:grid short:grid-cols-2 short:items-start' : ''}`}
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6 phone:overflow-visible phone:px-4 phone:py-4">
        <h1 className="sr-only">{title}</h1>
        <div className="flex max-w-5xl flex-col gap-6 phone:gap-5">{children}</div>
      </div>
      {board && (
        <div className="border-t border-line bg-bg px-4 pt-3 pb-4 phone:sticky phone:bottom-[var(--nav-h)] phone:z-10 phone:px-0 phone:pt-0 phone:pb-0 short:static">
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
