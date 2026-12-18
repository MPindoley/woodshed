import { useSyncExternalStore } from 'react'

// The `phone:` variant in index.css: narrow (portrait) or short (landscape) screens.
const PHONE = '(max-width: 47.99rem), (max-height: 31.25rem)'
const onChange = (cb: () => void) => {
  const m = matchMedia(PHONE)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/** True on the phone layout, for drawing that CSS can't switch (an SVG's scale). */
export const usePhone = () => useSyncExternalStore(onChange, () => matchMedia(PHONE).matches)
