import type { ReactNode } from 'react'
import { Icon } from './icons'

/**
 * Settings folded below the task: a ruled line with a turning chevron, the label and (muted) what they are set to
 * now; open it to change them.
 */
export function Disclosure({
  label = 'Options',
  summary,
  open,
  onToggle,
  children,
}: {
  label?: ReactNode
  summary?: ReactNode
  /** Held by the caller, for a fold that must stay open when its page is drawn again. */
  open?: boolean
  onToggle?: (open: boolean) => void
  children: ReactNode
}) {
  return (
    <details
      open={open}
      onToggle={(e) => onToggle?.(e.currentTarget.open)}
      className="group border-t border-line"
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2.5 text-base [&::-webkit-details-marker]:hidden">
        <Icon
          name="chevron-right"
          className="shrink-0 group-open:rotate-90 motion-safe:transition-transform motion-safe:duration-150"
        />
        <span className="shrink-0 font-extrabold">{label}</span>
        {summary && <span className="min-w-0 truncate text-muted">{summary}</span>}
      </summary>
      <div className="flex flex-col gap-4 pt-2 pb-4">{children}</div>
    </details>
  )
}
