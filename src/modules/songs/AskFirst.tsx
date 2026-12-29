import { useState } from 'react'
import { Button } from '../../ui/Button'

/** A quiet button that throws something away: it asks first, with the safe answer in focus, which hands it back. */
export function AskFirst(props: { action: string; question: string; keep: string; onYes: () => void }) {
  const [asking, setAsking] = useState<boolean>()
  if (!asking)
    return (
      <div className="-ml-4">
        <Button variant="ghost" autoFocus={asking === false} onClick={() => setAsking(true)}>
          {props.action}
        </Button>
      </div>
    )
  return (
    <div role="group" aria-label={props.question} className="flex flex-wrap items-center gap-2">
      <p className="w-full text-lg font-extrabold wrap-anywhere">{props.question}</p>
      <Button onClick={props.onYes}>{props.action}</Button>
      <Button autoFocus onClick={() => setAsking(false)}>
        {props.keep}
      </Button>
    </div>
  )
}
