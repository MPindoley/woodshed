import { useState } from 'react'
import { useKeys } from '../../ui/useKeys'

/**
 * Self-graded drill (until mic checking in Phase 2). Space shows the answer, then Space again counts it as
 * right and moves on; → is "got it", ← is "missed". Scores last for this visit only.
 */
export function useDrill(next: () => void, onReveal: () => void) {
  const [revealed, setRevealed] = useState(false)
  const [score, setScore] = useState({ right: 0, missed: 0 })
  const mark = (ok: boolean) => {
    setScore((s) => (ok ? { ...s, right: s.right + 1 } : { ...s, missed: s.missed + 1 }))
    setRevealed(false)
    next()
  }
  const reveal = () => {
    if (revealed) return mark(true)
    setRevealed(true)
    onReveal()
  }
  useKeys({ ' ': reveal, ArrowRight: () => mark(true), ArrowLeft: () => mark(false) })
  return { revealed, score, reveal, mark }
}

export type Drill = ReturnType<typeof useDrill>
