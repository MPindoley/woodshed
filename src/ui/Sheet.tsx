import type { ReactNode } from 'react'
import { useKeys } from './useKeys'

/** A panel: a bottom sheet over the page on a phone (backdrop, ✕ and Esc close it), inline on wider screens. */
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
        className="hidden phone:fixed phone:inset-0 phone:z-30 phone:block phone:bg-black/50"
      />
      <div
        role="dialog"
        aria-label={label}
        className="phone:fixed phone:inset-x-0 phone:bottom-0 phone:z-40 phone:max-h-[85dvh] phone:overflow-y-auto phone:rounded-t-xl phone:border-t phone:border-line phone:bg-panel phone:pb-[env(safe-area-inset-bottom)]"
      >
        <div className="hidden items-center justify-between px-4 pt-2 phone:flex">
          <span className="text-lg font-semibold">{label}</span>
          <button type="button" aria-label={`Close ${label}`} onClick={onClose} className="px-3 text-2xl">
            ✕
          </button>
        </div>
        {children}
      </div>
    </>
  )
}
