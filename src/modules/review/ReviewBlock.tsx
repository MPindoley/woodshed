import { useEffect, useRef, useState } from 'react'
import { db } from '../../data/db'
import { cardPrompt, DECKS, reviewQueue, type Deck } from '../../practice/decks'
import { NEW_PER_DAY, newToday, review, type Schedule } from '../../practice/review'
import { lickCard } from '../../practice/vocab'
import type { Lick } from '../../theory/licks'
import type { Degree } from '../../theory/types'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { Status, Verdict } from '../../ui/Verdict'
import { DegreesDrill } from '../ear/DegreesTab'
import { FindNoteDrill } from '../notes/FindNote'
import { usePedal } from '../today/running'
import { FormulaCard } from './FormulaCard'
import { LickCard } from './LickCard'
import { ProgressionCard } from './ProgressionCard'
import { SignatureCard } from './SignatureCard'

const NATURAL = /^[1-7]$/

/** Rate one card now and save its new schedule. */
function rate(stored: Map<string, Schedule>, id: string, ok: boolean) {
  const s = review(stored.get(id), id, ok, Date.now())
  stored.set(id, s)
  db.cards.put(s).catch((e: unknown) => console.warn('Could not save the card', e))
}

/** No card left: → goes on to the next block. */
function Done({ title, some, onDone }: { title: string; some: boolean; onDone: () => void }) {
  useKeys({ ' ': onDone, ArrowRight: onDone })
  usePedal(undefined, 'Next block')
  return (
    <Page title="Review">
      <Verdict
        size="lg"
        kind={some ? 'pass' : 'info'}
        title={title}
        detail="Go on to the next block, or it starts when the time is up."
      />
    </Page>
  )
}

/**
 * Today's spaced-repetition review: the cards due, then up to 8 new ones a day from the level's `decks`, each in its
 * own drill. A right answer (or a mic pass) rates the card Good, a miss Again; a missed card comes round again at
 * the end; with none left → goes on (`onDone`). With the `lick` deck, each learned lick without a card gets one, due
 * now; a card whose lick is gone (an own lick deleted) is skipped.
 */
export function ReviewBlock({
  tonic,
  decks,
  licks = [],
  onDone,
}: {
  tonic: string
  decks: readonly Deck[]
  /** The licks learned (steps 1–3 passed). */
  licks?: readonly Lick[]
  onDone: () => void
}) {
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
      // New cards come only from the level's decks: the other decks' cards stand in as seen and never due.
      const others = Object.entries(DECKS).flatMap(([deck, ids]) =>
        decks.includes(deck as Deck) ? [] : ids.map((id) => ({ id, due: Infinity })),
      )
      const learned = decks.includes('lick')
        ? licks.map((l) => ({ id: lickCard(l.id), due: now })).filter((c) => !stored.current.has(c.id))
        : []
      const known = new Set(licks.map((l) => lickCard(l.id)))
      const queue = reviewQueue(
        [...cards, ...learned, ...others],
        now,
        Math.max(0, NEW_PER_DAY - newToday(cards, now)),
      )
      setQueue(queue.filter((id) => !id.startsWith('lick:') || known.has(id)))
    }
    db.cards
      .toArray()
      .then(start)
      .catch(() => start([])) // no IndexedDB: review new cards for this session only
    return () => void (live = false)
  }, [decks, licks])

  if (!queue) return null
  const id = queue[0]
  const doneText = done
    ? `Review done for today: ${done} ${done === 1 ? 'card' : 'cards'}.`
    : 'Nothing due today.'
  const card = () => {
    if (!id) return <Done title={doneText} some={done > 0} onDone={onDone} />
    const onNext = (ok: boolean) => {
      rate(stored.current, id, ok)
      setDone((d) => d + 1)
      setQueue((q) => q && [...q.slice(1), ...(ok ? [] : [id])])
    }
    const key = `${done}:${id}`
    const p = cardPrompt(id)
    switch (p.deck) {
      case 'fret':
        return <FindNoteDrill key={key} card={{ note: p.note, string: p.string, onNext }} />
      case 'formula':
        return <FormulaCard key={key} root={tonic} quality={p.quality} onNext={onNext} />
      case 'signature':
        return <SignatureCard key={key} tonic={p.tonic} onNext={onNext} />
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
      case 'lick':
        return (
          <LickCard
            key={key}
            lick={licks.find((l) => lickCard(l.id) === id)!}
            tonic={tonic}
            onNext={onNext}
          />
        )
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
