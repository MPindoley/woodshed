import type { TakeRecording } from '../../data/db'
import { localDate } from '../../practice/calendar'
import { beforeAfter } from '../../practice/progress'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { usePlayer } from '../journal/player'
import { drillName } from '../../practice/drills'
import { day } from './format'
import { Reading } from './parts'

function Side(props: { label: string; take: TakeRecording; playing: boolean; onPlay: () => void }) {
  const { label, take, playing, onPlay } = props
  return (
    <div className="flex flex-col items-start gap-2">
      <p>
        <span className="font-extrabold">{label}</span>{' '}
        <span className="text-muted">{day(localDate(take.time))}</span>
      </p>
      <p className="text-base text-muted">{music(take.summary)}</p>
      <Button
        size="sm"
        icon={<Icon name={playing ? 'stop' : 'play'} size={16} />}
        aria-label={`${playing ? 'Stop' : 'Play'} the ${label.toLowerCase()} take, ${day(localDate(take.time))}`}
        onClick={onPlay}
      >
        {playing ? 'Stop' : 'Play'}
      </Button>
    </div>
  )
}

/** Each drill's first and latest saved take side by side, each playable. */
export function Takes({ takes }: { takes: TakeRecording[] }) {
  // The first and latest takes are never pruned, so their audio is always there.
  const { playing, toggle } = usePlayer()

  const side = (label: string, t: TakeRecording) => (
    <Side label={label} take={t} playing={playing === t.id} onPlay={() => toggle(t.id!)} />
  )
  const pairs = beforeAfter(takes.filter((t) => t.id !== undefined))
  if (!pairs.length)
    return (
      <Reading>
        Record a take in the Soloing Gym or in Today's Solo block to start your before and after.
      </Reading>
    )
  return (
    <>
      <Reading>
        {pairs.length} {pairs.length === 1 ? 'drill has' : 'drills have'} saved takes. Each drill's first and
        latest take are always kept.
      </Reading>
      <ul className="flex flex-col gap-5">
        {pairs.map((p) => (
          <li key={p.exercise} className="flex flex-col gap-2 border-t border-line pt-3">
            <h3 className="font-extrabold">{drillName(p.exercise, (p.latest ?? p.first).summary)}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {side('First', p.first)}
              {p.latest ? (
                side('Latest', p.latest)
              ) : (
                <p className="text-base text-muted">Your next take of this drill shows here as the latest.</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </>
  )
}
