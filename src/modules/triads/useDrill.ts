import { useEffect, useState } from 'react'
import { persistStorage, recentAttempts, saveAttempt } from '../../data/db'
import { useKeys } from '../../ui/useKeys'
import { usePedal } from '../today/running'

let persistAsked = false

/**
 * A drill item: Space shows the answer, then Space again (or →) counts it as right and moves on. On a 2-button
 * pedal, → is "got it" and ← first shows the answer, then a second ← is "missed".
 * The mic can pass an item (`pass` shows the answer), never fail it. One attempt is saved per item when it moves
 * on, so ← after a mic pass is the player overriding it.
 */
export function useDrill(
  next: (ok: boolean) => void,
  onReveal: () => void,
  { exercise, item }: { exercise: string; item: string },
) {
  const [revealed, setRevealed] = useState(false)
  const [micPass, setMicPass] = useState<{ cents?: number; ms?: number } | null>(null)
  const [turn, setTurn] = useState(0)
  const [score, setScore] = useState({ right: 0, missed: 0 })
  const [week, setWeek] = useState<{ right: number; total: number } | null>(null)
  // The item just graded, so the card can say how it went while the next one is up.
  const [last, setLast] = useState<{ ok: boolean; item: string; mic: boolean } | null>(null)
  useEffect(() => {
    let live = true
    recentAttempts(exercise, 7)
      .then((a) => live && setWeek({ right: a.filter((x) => x.result === 'pass').length, total: a.length }))
      .catch(() => {}) // no IndexedDB (private window): the drill still works, nothing is kept
    return () => void (live = false)
  }, [exercise])

  const mark = (ok: boolean) => {
    const mic = ok && micPass
    saveAttempt({
      exercise,
      item,
      result: ok ? 'pass' : 'miss',
      source: mic ? 'mic' : 'self',
      ...(mic && micPass),
    }).catch((e) => console.warn('Could not save the attempt', e))
    if (!persistAsked) void persistStorage().catch(() => {})
    persistAsked = true
    setScore((s) => (ok ? { ...s, right: s.right + 1 } : { ...s, missed: s.missed + 1 }))
    setWeek((w) => w && { right: w.right + (ok ? 1 : 0), total: w.total + 1 })
    setLast({ ok, item, mic: !!mic })
    setRevealed(false)
    setMicPass(null)
    setTurn((t) => t + 1)
    next(ok)
  }
  const reveal = () => {
    if (revealed) return mark(true)
    setRevealed(true)
    onReveal()
  }
  const pass = (heard: { cents?: number; ms?: number } = {}) => {
    if (revealed) return
    setMicPass(heard)
    setRevealed(true)
  }
  useKeys({ ' ': reveal, ArrowRight: () => mark(true), ArrowLeft: () => (revealed ? mark(false) : reveal()) })
  usePedal(revealed ? 'Missed' : 'Show answer', 'Got it')
  return { revealed, micPass, turn, score, week, last, reveal, mark, pass }
}

export type Drill = ReturnType<typeof useDrill>
