import { useEffect, useRef } from 'react'
import { Button } from '../../ui/Button'

const KEEP_KEYS = new Set(['Escape', 'ArrowRight', 'PageDown'])

/**
 * A modal question over a running session. "Keep practicing" is the default: it has the focus, and Esc, → and
 * Page Down choose it. While open the dialog takes every key, so the drill behind it hears none. Closing it puts
 * focus back where it was.
 */
export function Confirm(props: { title: string; leave: string; onKeep: () => void; onLeave: () => void }) {
  const { title, leave, onKeep, onLeave } = props
  const ref = useRef<HTMLDialogElement>(null)
  const keep = useRef(onKeep)
  useEffect(() => {
    keep.current = onKeep
  })
  useEffect(() => {
    const dialog = ref.current!
    // React detaches the dialog before this cleanup runs, so the browser can't put focus back by itself.
    const back = document.activeElement as HTMLElement | null
    dialog.showModal()
    // Capture on window runs before every useKeys listener; stopping it there keeps the drill out of it.
    const onKey = (e: KeyboardEvent) => {
      e.stopPropagation()
      if (!KEEP_KEYS.has(e.key)) return
      e.preventDefault()
      keep.current()
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('keydown', onKey, true)
      dialog.close()
      back?.focus()
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      // Esc or Android's back gesture.
      onCancel={(e) => {
        e.preventDefault()
        onKeep()
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-sm border border-line bg-panel p-6 text-ink shadow-sheet backdrop:bg-black/50"
    >
      <p className="text-xl font-extrabold">{title}</p>
      <p className="mt-1 text-base text-muted">Blocks so far are saved.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="primary" size="lg" kbd="ArrowRight" onClick={onKeep}>
          Keep practicing
        </Button>
        <Button size="lg" onClick={onLeave}>
          {leave}
        </Button>
      </div>
    </dialog>
  )
}
