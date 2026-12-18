import type { ReactNode } from 'react'
import { Icon } from '../../ui/icons'

/** Settings folded below the task: a ruled line that opens them. */
export function Adjust({ label = 'Adjust', children }: { label?: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-base font-semibold text-muted transition-colors duration-150 hover:text-ink [&::-webkit-details-marker]:hidden">
        <Icon name="chevron-right" className="motion-safe:transition-transform group-open:rotate-90" />
        {label}
      </summary>
      <div className="flex flex-wrap items-end gap-x-5 gap-y-3 pt-1 pb-3">{children}</div>
    </details>
  )
}
