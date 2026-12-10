import type { ReactNode } from 'react'

/** Module layout: controls and reading above, the fretboard full width along the bottom. */
export function Page({ title, board, children }: { title: string; board?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
        <h1 className="mb-4 text-2xl font-semibold">{title}</h1>
        <div className="flex flex-col gap-5">{children}</div>
      </div>
      {board && <div className="border-t border-line bg-panel px-4 pt-3 pb-4">{board}</div>}
    </div>
  )
}

/** A row of controls that wraps on narrow screens. */
export function Controls({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-end gap-x-5 gap-y-3">{children}</div>
}
