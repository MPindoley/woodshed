import { useEffect, useRef } from 'react'

/** For where a page begins that took another's place (with `tabIndex={-1}`): the button that led to it is gone, and its focus with it. */
export function useArrival<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => {
    ref.current?.focus({ preventScroll: true })
  }, [])
  return ref
}
