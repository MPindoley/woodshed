import type { TakeRecording } from '../../data/db'
import { formatDay, localDate } from '../../practice/calendar'
import { IconButton } from '../../ui/Button'
import { Panel } from '../../ui/Field'
import { Icon } from '../../ui/icons'
import { music } from '../../ui/music'
import { takesByDrill } from './journal'
import { KEEP_RULE, type Player } from './player'

const clock = (time: number) =>
  new Date(time).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const day = (time: number) => formatDay(localDate(time), { weekday: 'short', day: 'numeric', month: 'short' })

/** Saved takes, each with play, its summary and a star that keeps it. `named` adds the drill's name. */
export function TakeList(props: {
  takes: TakeRecording[]
  player: Player
  onStar: (id: number, starred: boolean) => void
  /** Show the day (the Takes view) rather than only the time (a session's own takes). */
  dated?: boolean
}) {
  const { player } = props
  return (
    <ul className="flex flex-col">
      {props.takes.map((t) => {
        const id = t.id!
        const on = player.playing === id
        const when = props.dated ? `${day(t.time)}, ${clock(t.time)}` : clock(t.time)
        return (
          <li key={id} className="flex items-start gap-3 border-t border-line py-2 first:border-t-0">
            <IconButton
              label={on ? `Stop the take from ${when}` : `Play the take from ${when}`}
              onClick={() => player.toggle(id)}
            >
              <Icon name={on ? 'stop' : 'play'} />
            </IconButton>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-2">
              <p className="text-base">
                <span className="font-extrabold">{when}</span>
                {on && <span className="text-muted"> · playing</span>}
                {t.starred && <span className="text-muted"> · starred, kept</span>}
              </p>
              {t.summary && <p className="text-base text-muted">{music(t.summary)}</p>}
            </div>
            <IconButton
              label={`Star the take from ${when} to keep it`}
              aria-pressed={t.starred}
              onClick={() => props.onStar(id, !t.starred)}
            >
              <Icon name={t.starred ? 'star-filled' : 'star'} />
            </IconButton>
          </li>
        )
      })}
    </ul>
  )
}

/** Every saved take, by drill. */
export function TakesView(props: {
  takes: TakeRecording[]
  player: Player
  onStar: (id: number, starred: boolean) => void
}) {
  if (!props.takes.length)
    return (
      <p className="text-lg">
        No takes yet. Each take from a Solo or Create block, the free-play day, a capstone or a song you comp
        is saved here.
      </p>
    )
  return (
    <>
      <p className="text-base text-muted">{KEEP_RULE}</p>
      {takesByDrill(props.takes).map((g) => (
        <Panel
          key={g.exercise}
          title={`${g.name} · ${g.takes.length} ${g.takes.length === 1 ? 'take' : 'takes'}`}
        >
          <TakeList takes={g.takes} player={props.player} onStar={props.onStar} dated />
        </Panel>
      ))}
    </>
  )
}
