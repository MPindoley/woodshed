import { memo } from 'react'
import type { Attempt, PracticeSession, TakeRecording } from '../../data/db'
import { formatDay } from '../../practice/calendar'
import { levelOf } from '../../practice/curriculum'
import { Disclosure } from '../../ui/Disclosure'
import { LETTERS, Mark } from '../../ui/Engraving'
import { sessionBlocks } from './journal'
import type { Player } from './player'
import { TakeList } from './Takes'

const ran = (seconds?: number) =>
  seconds === undefined ? 'ended early' : seconds < 60 ? `${seconds} s` : `${Math.round(seconds / 60)} min`

/**
 * One session, folded to a line (its day and how it went); open, its blocks with what each saved, the reflection
 * and its takes.
 */
export function SessionEntry(props: {
  s: PracticeSession
  attempts: Attempt[]
  takes: TakeRecording[]
  player: Player
  onStar: (id: number, starred: boolean) => void
}) {
  const { s, takes } = props
  const minutes = Math.round(s.blocks.reduce((t, b) => t + b.seconds, 0) / 60)
  const check =
    s.kind === 'check' &&
    `Re-entry check${s.placed ? ` · placed at level ${s.placed}, ${levelOf(s.placed).name}` : ''}`
  const meta = [
    check,
    `${minutes} of ${s.length} min`,
    s.guitar && (s.guitar === 'electric' ? 'Electric' : 'Acoustic'),
    s.rating && `rated ${s.rating} of 5`,
    takes.length && `${takes.length} ${takes.length === 1 ? 'take' : 'takes'}`,
  ].filter(Boolean)
  return (
    <Disclosure
      label={formatDay(s.date, { weekday: 'short', day: 'numeric', month: 'short' })}
      summary={meta.join(' · ')}
    >
      {/* The folded line is cut short on a phone: say it whole there. Only to the eye: the summary holds it whole. */}
      <p aria-hidden className="hidden text-base text-muted phone:block">
        {meta.join(' · ')}
      </p>
      {s.note && <p className="text-lg">“{s.note}”</p>}
      <Blocks s={s} attempts={props.attempts} />
      {takes.length > 0 && (
        <section aria-label="Takes" className="flex flex-col gap-1">
          <h3 className="text-sm font-semibold text-muted">Takes</h3>
          <TakeList takes={takes} player={props.player} onStar={props.onStar} />
        </section>
      )}
    </Disclosure>
  )
}

/** Kept while its session stands: the journal can hold hundreds, and a star or a playing take changes none. */
const Blocks = memo(function Blocks({ s, attempts }: { s: PracticeSession; attempts: Attempt[] }) {
  const blocks = sessionBlocks(s, attempts)
  return (
    <ol aria-label="Blocks" className="flex flex-col">
      {blocks.map((b, i) => (
        <li key={b.id} className="flex gap-3 border-t border-line py-2 first:border-t-0">
          <span className="flex h-[1lh] w-[18px] shrink-0 items-center">
            {b.id !== 'other' && <Mark size="sm">{LETTERS[i]}</Mark>}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <p className="text-base">
              <span className="font-extrabold">{b.title}</span>
              {b.id !== 'other' && <span className="text-muted"> · {ran(b.seconds)}</span>}
            </p>
            {b.lines.map((l) => (
              <p key={l} className="text-base">
                {l}
              </p>
            ))}
          </div>
        </li>
      ))}
    </ol>
  )
})
