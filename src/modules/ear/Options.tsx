import type { ReactNode } from 'react'
import { Icon } from '../../ui/icons'

/** A drill's settings, folded under the drill: "Options" and what they are set to now, open to change them. */
export function Options({ summary, children }: { summary?: string; children: ReactNode }) {
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 text-base [&::-webkit-details-marker]:hidden">
        <Icon
          name="chevron-down"
          className="shrink-0 group-open:rotate-180 motion-safe:transition-transform motion-safe:duration-150"
        />
        <span className="font-extrabold">Options</span>
        {summary && <span className="min-w-0 truncate text-muted">{summary}</span>}
      </summary>
      <div className="flex flex-col gap-5 pt-2 pb-4">{children}</div>
    </details>
  )
}

/**
 * A drill's buttons. On a phone they sit in two columns like the pedal: the ← action on the left, the → action on
 * the right (a lone → button takes `phone:col-start-2`).
 */
export function Actions({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 phone:grid phone:grid-cols-2">{children}</div>
}
