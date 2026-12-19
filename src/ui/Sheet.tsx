import { useEffect, useRef, type ReactNode } from 'react'
import { IconButton } from './Button'
import { Icon } from './icons'

/**
 * A panel over the page: a bottom sheet on a phone, a popover under the header on wider screens. A modal
 * <dialog>, so focus moves in, stays in, and goes back to where it was when it closes. Esc, ✕ and a tap outside
 * close it.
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
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    // React detaches the dialog before this cleanup runs, so the browser can't put focus back by itself.
    const back = document.activeElement as HTMLElement | null
    dialog.showModal()
    return () => {
      dialog.close()
      back?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      // A click on the dialog itself (not its content) is a click on the backdrop.
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="sheet-in fixed top-[3.75rem] right-4 bottom-auto left-auto m-0 max-h-[calc(100dvh-5rem)] w-[min(28rem,calc(100vw-2rem))] max-w-none overflow-y-auto border border-line bg-panel text-ink shadow-sheet backdrop:bg-transparent phone:top-auto phone:right-0 phone:bottom-0 phone:left-0 phone:max-h-[85dvh] phone:w-auto phone:border-x-0 phone:border-b-0 phone:border-t-ink phone:pb-[env(safe-area-inset-bottom)] phone:backdrop:bg-black/50"
    >
      <div className="flex items-center justify-between gap-3 border-b border-line py-1 pr-1 pl-4">
        <span className="text-lg font-extrabold">{label}</span>
        <IconButton label={`Close ${label}`} onClick={onClose} className="border-transparent">
          <Icon name="close" />
        </IconButton>
      </div>
      {children}
    </dialog>
  )
}
