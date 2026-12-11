import { useState } from 'react'
import { Segmented } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'

const RATINGS = [
  [1, '1 · rough'],
  [2, '2'],
  [3, '3 · okay'],
  [4, '4'],
  [5, '5 · great'],
] as const

export interface Reflection {
  rating?: number
  note: string
}

/**
 * The last block: one line on how it went and a 1–5 rating, then Finish. ← and → move the rating (from 3), so
 * the pedal can rate; `onChange` lets the session save what's there when the block's time runs out.
 */
export function Reflect(props: { onFinish: (r: Reflection) => void; onChange: (r: Reflection) => void }) {
  const [rating, setRatingState] = useState<number>()
  const [note, setNoteState] = useState('')
  const setRating = (r: number) => {
    setRatingState(r)
    props.onChange({ rating: r, note: note.trim() })
  }
  const setNote = (n: string) => {
    setNoteState(n)
    props.onChange({ rating, note: n.trim() })
  }
  const finish = () => props.onFinish({ rating, note: note.trim() })
  useKeys({
    ...Object.fromEntries(RATINGS.map(([r]) => [String(r), () => setRating(r)])),
    ArrowLeft: () => setRating(Math.max(1, (rating ?? 4) - 1)),
    ArrowRight: () => setRating(Math.min(5, (rating ?? 2) + 1)),
    Enter: finish,
  })
  return (
    <Page title="Reflect">
      <form
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault()
          finish()
        }}
      >
        <label className="flex flex-col gap-1 text-base text-muted">
          One line on today
          <input
            value={note}
            maxLength={200}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What clicked, what to try tomorrow"
            className="rounded-md border border-line bg-bg px-3 py-2 text-lg text-ink"
          />
        </label>
        <Segmented
          label="How did it go? (keys 1–5, or ← →)"
          value={rating ?? 0}
          options={RATINGS}
          onChange={setRating}
        />
        <div>
          <button type="submit" className="rounded-lg bg-accent px-6 py-3 text-xl font-semibold text-bg">
            Finish session (Enter)
          </button>
        </div>
      </form>
    </Page>
  )
}
