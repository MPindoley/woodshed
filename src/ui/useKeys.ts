import { useEffect, useRef, type RefObject } from 'react'

type Handlers = Record<string, () => void>

// Page-turner pedals often send Page Down / Page Up instead of the arrows.
const ALIAS: Record<string, string> = { PageDown: 'ArrowRight', PageUp: 'ArrowLeft' }
// The inputs nobody types into; every other type is a text field.
const NOT_TEXT = new Set(['checkbox', 'radio', 'range'])

// Whether the focus was last moved by mouse or touch rather than Tab. (`?.`: the unit tests have no window.)
let byPointer = false
globalThis.addEventListener?.('pointerdown', () => (byPointer = true), true)
globalThis.addEventListener?.('keydown', (e) => e.key === 'Tab' && (byPointer = false), true)

/**
 * Whether the focused element keeps a key for itself. A text field keeps them all. A select, slider or checkbox
 * keeps none of the pedal's, and the others only when the player got to it with Tab: after a touch, → is the drill's.
 */
function keepsKey(el: HTMLInputElement, key: string, byPointer: boolean) {
  if (el.isContentEditable || el.tagName === 'TEXTAREA') return true
  if (el.tagName === 'INPUT' && !NOT_TEXT.has(el.type)) return true
  return (el.tagName === 'INPUT' || el.tagName === 'SELECT') && !byPointer && !(key in ALIAS)
}

/** Run a key's handler, unless the focused control keeps the key. */
export function handleKey(e: KeyboardEvent, handlers: Handlers, byPointer: boolean) {
  const el = e.target as HTMLInputElement
  if (e.metaKey || e.ctrlKey || e.altKey || keepsKey(el, e.key, byPointer)) return
  const run = handlers[e.key] ?? handlers[ALIAS[e.key] ?? '']
  if (!run) return
  e.preventDefault()
  // A focused button would also "click" on Space; drop focus so the key only does one thing.
  if (el.tagName === 'BUTTON') el.blur()
  // A held key or pedal repeats: it counts once.
  if (!e.repeat) run()
}

// The key handlers of the drill (and session) on the page now.
const live = new Set<RefObject<Handlers>>()

/** Whether an arrow pressed on the neck is the drill's: it has a use for it, and the neck was tapped, not tabbed to. */
export const drillTakes = (key: string) => byPointer && [...live].some((r) => r.current[key])

/**
 * Window key handlers by `KeyboardEvent.key` (' ', 'ArrowRight', …), so a page-turner pedal drives the page.
 * Keys typed into a text field are left alone; so are the arrows and Space on a control reached with Tab.
 */
export function useKeys(handlers: Handlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => handleKey(e, ref.current, byPointer)
    window.addEventListener('keydown', onKey)
    live.add(ref)
    return () => {
      window.removeEventListener('keydown', onKey)
      live.delete(ref)
    }
  }, [])
}
