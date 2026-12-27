import { useLayoutEffect, useRef } from 'react'

/** The ref for a neck's sideways scroller. It starts at the nut, which a mirrored neck has at the right-hand end. */
export function useStrip(leftHanded: boolean) {
  const strip = useRef<HTMLDivElement>(null)
  // Only when the neck turns round: Today's pause re-runs effects, and must not undo a swipe.
  const mirrored = useRef(false)
  useLayoutEffect(() => {
    if (!strip.current || mirrored.current === leftHanded) return
    mirrored.current = leftHanded
    strip.current.scrollLeft = leftHanded ? strip.current.scrollWidth : 0
  })
  return strip
}
