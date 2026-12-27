import type { PracticeSession } from '../../data/db'
import type { Block } from '../../practice/routine'
import { Actions, Button } from '../../ui/Button'

/** Today's session was cut off: → carries on in the block it stopped in, ← starts a fresh one (Today binds the keys). */
export function CarryOn(props: {
  from: PracticeSession
  blocks: Block[]
  onCarryOn: () => void
  onFresh: () => void
}) {
  const { from, blocks } = props
  const minutes = Math.round(from.blocks.reduce((t, b) => t + b.seconds, 0) / 60)
  return (
    <div className="flex flex-col gap-3">
      <p className="text-lg">
        <span className="font-extrabold">
          Your {from.kind ?? 'session'} stopped in {blocks.find((b) => b.id === from.at)?.title}.
        </span>{' '}
        <span className="text-muted">
          {minutes} of {from.length} min played.
        </span>
      </p>
      <Actions>
        <Button size="lg" kbd="ArrowLeft" onClick={props.onFresh}>
          Start fresh
        </Button>
        <Button variant="primary" size="lg" kbd="ArrowRight" onClick={props.onCarryOn}>
          Carry on
        </Button>
      </Actions>
    </div>
  )
}
