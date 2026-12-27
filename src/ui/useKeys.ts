import { useEffect, useRef, type RefObject } from 'react'

type Handlers = Record<string, () => void>

// Page-turner pedals often send Page Down / Page Up instead of the arrows.
const ALIAS: Record<string, string> = { PageDown: 'ArrowRight', PageUp: 'ArrowLeft' }
// The inputs nobody types into; every other type is a text field.
const NOT_TEXT = new Set(['checkbox', 'range'])
// What Space or Enter presses when the player has tabbed to it.
const CONTROLS = new Set(['BUTTON', 'A', 'SUMMARY', 'SELECT', 'INPUT'])

// Whether the focus was last moved by mouse or touch rather than Tab. (`?.`: the unit tests have no window.)
let byPointer = false
globalThis.addEventListener?.('pointerdown', () => (byPointer = true), true)
globalThis.addEventListener?.('keydown', (e) => e.key === 'Tab' && (byPointer = false), true)

/**
 * Whether the focused element keeps a key for itself. A text field keeps them all. Any other control keeps none
 * after a touch or click, and never the pedal's Page Up and Page Down. One the player tabbed to keeps Space and
 * Enter, which press it, and a select or slider its arrows too.
 */
function keepsKey(el: HTMLInputElement, key: string, byPointer: boolean) {
  if (el.isContentEditable || el.tagName === 'TEXTAREA') return true
  if (el.tagName === 'INPUT' && !NOT_TEXT.has(el.type)) return true
  if (byPointer || key in ALIAS) return false
  return key === ' ' || key === 'Enter'
    ? CONTROLS.has(el.tagName)
    : el.tagName === 'SELECT' || el.type === 'range'
}

/** Run a key's handler, unless the focused control keeps the key. */
export function handleKey(e: KeyboardEvent, handlers: Handlers, byPointer: boolean) {
  const el = e.target as HTMLInputElement
  if (e.metaKey || e.ctrlKey || e.altKey || keepsKey(el, e.key, byPointer)) return
  const run = handlers[e.key] ?? handlers[ALIAS[e.key] ?? '']
  if (!run) return
  e.preventDefault()
  // A tapped button would also "click" on Space; drop focus so the key only does one thing.
  if (byPointer && el.tagName === 'BUTTON') el.blur()
  // A held key or pedal repeats: it counts once. (↑ and ↓ only nudge a tempo, so holding one glides.)
  if (!e.repeat || e.key === 'ArrowUp' || e.key === 'ArrowDown') run()
}

// The key handlers of the drill (and session) on the page now.
const live = new Set<RefObject<Handlers>>()

/** Whether an arrow pressed on the neck is the drill's: it has a use for it, and the neck was tapped, not tabbed to. */
export const drillTakes = (key: string) => byPointer && [...live].some((r) => r.current[key])

/**
 * Window key handlers by `KeyboardEvent.key` (' ', 'ArrowRight', …), so a page-turner pedal drives the page.
 * `keepsKey` says when the focused control has the key instead, and an open sheet or dialog has them all.
 */
export function useKeys(handlers: Handlers) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!document.querySelector('dialog[open]')) handleKey(e, ref.current, byPointer)
    }
    window.addEventListener('keydown', onKey)
    live.add(ref)
    return () => {
      window.removeEventListener('keydown', onKey)
      live.delete(ref)
    }
  }, [])
}
