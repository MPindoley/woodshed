import { useEffect, useRef } from 'react'

const KEEP_KEYS = new Set(['Escape', 'ArrowRight', 'PageDown'])

/**
 * A modal question over a running session. "Keep practicing" is the default: it has the focus, and Esc, → and
 * Page Down choose it. While open the dialog takes every key, so the drill behind it hears none.
 */
export function Confirm(props: { text: string; leave: string; onKeep: () => void; onLeave: () => void }) {
  const { text, leave, onKeep, onLeave } = props
  const ref = useRef<HTMLDialogElement>(null)
  const keep = useRef(onKeep)
  useEffect(() => {
    keep.current = onKeep
  })
  useEffect(() => {
    const dialog = ref.current!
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
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={text}
      // Esc or Android's back gesture.
      onCancel={(e) => {
        e.preventDefault()
        onKeep()
      }}
      className="m-auto max-w-md rounded-xl border border-line bg-panel p-6 text-ink backdrop:bg-black/60"
    >
      <p className="text-2xl">{text}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={onKeep}
          className="rounded-lg bg-accent px-6 py-3 text-xl font-semibold text-bg"
        >
          Keep practicing (→)
        </button>
        <button
          type="button"
          onClick={onLeave}
          className="rounded-md border border-line px-4 py-3 text-lg hover:border-muted"
        >
          {leave}
        </button>
      </div>
    </dialog>
  )
}
