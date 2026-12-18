import type { ReactNode } from 'react'
import { IconButton } from './Button'
import { useKeys } from './useKeys'

/**
 * A panel over the page: a bottom sheet on a phone, a popover under the header on wider screens. The backdrop,
 * ✕ and Esc close it.
 */
export function Sheet({
  label,
  onClose,
  children,
}: {
  label: string
  onClose: () => void
  children: ReactNode
}) {
  useKeys({ Escape: onClose })
  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Close ${label}`}
        onClick={onClose}
        className="fixed inset-0 z-30 cursor-default phone:bg-black/50"
      />
      <div
        role="dialog"
        aria-label={label}
        className="sheet-in fixed top-[3.75rem] right-4 z-40 max-h-[calc(100dvh-5rem)] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto border border-line bg-panel shadow-sheet phone:top-auto phone:right-0 phone:bottom-0 phone:left-0 phone:max-h-[85dvh] phone:w-auto phone:border-x-0 phone:border-b-0 phone:border-t-ink phone:pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-line py-1 pr-1 pl-4">
          <span className="text-lg font-extrabold">{label}</span>
          <IconButton label={`Close ${label}`} onClick={onClose} className="border-transparent">
            <svg
              viewBox="0 0 16 16"
              aria-hidden
              className="size-4"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" strokeLinecap="round" />
            </svg>
          </IconButton>
        </div>
        {children}
      </div>
    </>
  )
}
