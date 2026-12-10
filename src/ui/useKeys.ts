import { useEffect, useRef } from 'react'

const TYPING = new Set(['INPUT', 'TEXTAREA', 'SELECT'])
// Page-turner pedals often send Page Down / Page Up instead of the arrows.
const ALIAS: Record<string, string> = { PageDown: 'ArrowRight', PageUp: 'ArrowLeft' }

/**
 * Window key handlers by `KeyboardEvent.key` (' ', 'ArrowRight', …), so a page-turner pedal drives the page.
 * Keys typed into a field are left alone.
 */
export function useKeys(handlers: Record<string, () => void>) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (TYPING.has(el.tagName) || el.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return
      const run = ref.current[e.key] ?? ref.current[ALIAS[e.key] ?? '']
      if (!run) return
      e.preventDefault()
      // A focused button would also "click" on Space; drop focus so the key only does one thing.
      if (el instanceof HTMLButtonElement) el.blur()
      run()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
