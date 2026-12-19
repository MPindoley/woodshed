import { useEffect, useRef, useState } from 'react'
import { db } from '../../data/db'
import { cardPrompt, reviewQueue } from '../../practice/decks'
import { NEW_PER_DAY, newToday, review, type Schedule } from '../../practice/review'
import type { Degree } from '../../theory/types'
import { Page } from '../../ui/Page'
import { Status, Verdict } from '../../ui/Verdict'
import { DegreesDrill } from '../ear/DegreesTab'
import { FindNote } from '../notes/FindNote'
import { FormulaCard } from './FormulaCard'
import { ProgressionCard } from './ProgressionCard'

const NATURAL = /^[1-7]$/

/** Rate one card now and save its new schedule. */
function rate(stored: Map<string, Schedule>, id: string, ok: boolean) {
  const s = review(stored.get(id), id, ok, Date.now())
  stored.set(id, s)
  db.cards.put(s).catch((e: unknown) => console.warn('Could not save the card', e))
}

/**
 * Today's spaced-repetition review: the cards due, then up to 8 new ones a day, each in its own drill. A right
 * answer (or a mic pass) rates the card Good, a miss Again; a missed card comes round again at the end.
 */
export function ReviewBlock({ tonic }: { tonic: string }) {
  const [queue, setQueue] = useState<string[] | null>(null)
  const [done, setDone] = useState(0)
  const stored = useRef(new Map<string, Schedule>())
  // Load once: Today's pause re-runs effects on resume, and the queue (missed cards at its end) must survive it.
  const loaded = useRef(false)
  useEffect(() => {
    if (loaded.current) return
    let live = true
    const start = (cards: Schedule[]) => {
      if (!live) return
      loaded.current = true
      stored.current = new Map(cards.map((c) => [c.id, c]))
      const now = Date.now()
      setQueue(reviewQueue(cards, now, Math.max(0, NEW_PER_DAY - newToday(cards, now))))
    }
    db.cards
      .toArray()
      .then(start)
      .catch(() => start([])) // no IndexedDB: review new cards for this session only
    return () => void (live = false)
  }, [])

  if (!queue) return null
  const id = queue[0]
  const doneText = done
    ? `Review done for today: ${done} ${done === 1 ? 'card' : 'cards'}.`
    : 'Nothing due today.'
  const card = () => {
    if (!id)
      return (
        <Page title="Review">
          <Verdict
            size="lg"
            kind={done ? 'pass' : 'info'}
            title={doneText}
            detail="The next block starts when the time is up."
          />
        </Page>
      )
    const onNext = (ok: boolean) => {
      rate(stored.current, id, ok)
      setDone((d) => d + 1)
      setQueue((q) => q && [...q.slice(1), ...(ok ? [] : [id])])
    }
    const key = `${done}:${id}`
    const p = cardPrompt(id)
    switch (p.deck) {
      case 'fret':
        return <FindNote key={key} card={{ note: p.note, string: p.string, onNext }} />
      case 'formula':
        return <FormulaCard key={key} root={tonic} quality={p.quality} onNext={onNext} />
      case 'degree':
        return (
          <DegreesDrill
            key={key}
            tonic={tonic}
            set={NATURAL.test(p.degree) ? 'major' : 'chromatic'}
            title="Review"
            card={{ degree: p.degree as Degree, onNext }}
          />
        )
      case 'progression':
        return <ProgressionCard key={key} tonic={tonic} text={p.text} onNext={onNext} />
    }
  }
  return (
    <>
      {/* Stays on the page from card to card, so finishing the queue is announced. */}
      <Status className="sr-only">{!id && doneText}</Status>
      {card()}
    </>
  )
}
