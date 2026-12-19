import { useState } from 'react'
import { Button, Chip } from '../../ui/Button'
import { TextInput } from '../../ui/Field'
import { Page } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'

const RATINGS = [
  [1, 'rough'],
  [2, ''],
  [3, 'okay'],
  [4, ''],
  [5, 'great'],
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
        className="flex flex-col gap-6"
        onSubmit={(e) => {
          e.preventDefault()
          finish()
        }}
      >
        <div role="group" aria-label="How did it go? 1 to 5" className="flex flex-col gap-2">
          <p className="text-2xl font-extrabold">How did it go?</p>
          <div className="flex gap-2">
            {RATINGS.map(([r, word]) => (
              <Chip
                key={r}
                state={rating === r ? 'selected' : 'idle'}
                aria-pressed={rating === r}
                aria-label={word ? `${r}, ${word}` : String(r)}
                onClick={() => setRating(r)}
                className="h-16 flex-1 sm:w-20 sm:flex-none"
              >
                <span className="text-2xl leading-none font-extrabold">{r}</span>{' '}
                <span className="h-4 text-xs font-semibold">{word}</span>
              </Chip>
            ))}
          </div>
        </div>
        <TextInput
          label="One line on today"
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
          placeholder="What clicked, what to try tomorrow"
          className="text-lg"
        />
        <div>
          <Button type="submit" variant="primary" size="lg" kbd="Enter">
            Finish session
          </Button>
        </div>
      </form>
    </Page>
  )
}
