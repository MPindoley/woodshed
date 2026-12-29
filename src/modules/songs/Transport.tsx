import type { ReactNode } from 'react'
import { QUARTER, sectionsOf, timeline, type Song } from '../../theory/song'
import { Button } from '../../ui/Button'
import { Disclosure } from '../../ui/Disclosure'
import { Segmented, Toggle } from '../../ui/Field'
import { Controls } from '../../ui/Page'
import { useKeys } from '../../ui/useKeys'
import { BandParts } from '../harmony/BandControls'
import { PlayButton } from '../rhythm/parts'
import { usePedal } from '../today/running'
import { beatOf } from './loop'
import type { SongPlay, SongPlayer } from './useSong'

export interface TransportProps {
  /** What plays, as it is given to `useSong`. */
  play: SongPlay
  player: SongPlayer
  /** What he changes of it. */
  onChange: (patch: Partial<Omit<SongPlay, 'song' | 'order'>>) => void
  /** The written bars picked to play, `to` not included; without it, the whole song. */
  range?: readonly [from: number, to: number]
}

const SPEEDS = [0.5, 0.6, 0.7, 0.8, 0.9, 1].map((s) => [s, String(Math.round(s * 100))] as const)

const barsOf = (song: Song, range: TransportProps['range']) => range ?? ([0, song.bars.length] as const)

/** Bars in words: "Chorus, bars 5–8". */
function inWords({ bars }: Song, [from, to]: readonly [number, number]) {
  if (from === 0 && to >= bars.length) return 'the whole song'
  const section = sectionsOf(bars).find((s) => s.from === from && s.to === to && bars[from]!.section)
  const which = to - from === 1 ? `bar ${from + 1}` : `bars ${from + 1}–${to}`
  return section ? `${section.name}, ${which}` : which
}

/** What sounds, in a few words, for the closed fold. */
function soundInWords({ song, tracks, mute, click, countIn }: SongPlay) {
  const on = tracks.flatMap((t) => song.tracks[t]?.name ?? [])
  const band = song.style && Object.values(mute).some((m) => !m)
  return [
    ...(on.length > 2
      ? [on.length < song.tracks.length ? `${on.length} of ${song.tracks.length} tracks` : 'all tracks']
      : on),
    ...(band ? ['band'] : []),
    ...(click ? ['click'] : []),
    ...(countIn ? ['count-in'] : []),
  ].join(', ')
}

/** A named group of switches, as a song's own bass and the band's may both be there. */
function Group({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-muted">{name}</p>
      {children}
    </div>
  )
}

/**
 * Plays a song, in one row: → starts and stops, ← starts over, and where it is. `TransportSettings` goes with it, with
 * the same props.
 */
export function Transport({ play, player, range }: TransportProps) {
  const { song, order } = play
  const { spot, playing } = player
  const toggle = () => (playing ? player.stop() : player.play())
  const again = () => playing && player.play()
  useKeys({ ' ': toggle, ArrowRight: toggle, ArrowLeft: again })
  usePedal(playing ? 'Start over' : undefined, playing ? 'Stop' : 'Start')
  const [from, to] = barsOf(song, range)
  const counted = spot?.bar === -1 && song.bars[order[0]!]
  return (
    <section aria-label="Play" className="flex items-center gap-2">
      <Button
        size="lg"
        kbd="ArrowLeft"
        aria-label="Start over"
        disabled={!playing}
        onClick={again}
        className="shrink-0"
      >
        <span className="phone:hidden short:inline">Start over</span>
      </Button>
      <PlayButton
        variant="primary"
        size="lg"
        kbd="ArrowRight"
        playing={playing}
        disabled={!order.length}
        onClick={toggle}
        className="shrink-0"
      />
      <p className="ml-2 min-w-0 text-lg text-muted tabular-nums">
        {counted
          ? `Count-in ${Math.floor((spot!.tick * counted.time[1]) / (4 * QUARTER)) + 1}`
          : spot
            ? `Bar ${spot.bar + 1} of ${song.bars.length}`
            : `${to - from} ${to - from === 1 ? 'bar' : 'bars'}`}
      </p>
    </section>
  )
}

/** What goes with `Transport` below it: speed and loop in reach, and the count-in, the click and what sounds in a fold. */
export function TransportSettings({ play, player, onChange, range }: TransportProps) {
  const { song, order, speed, loop, tracks, mute, click, countIn } = play
  const { spot } = player
  const now = timeline(song, order, speed)[spot && spot.step >= 0 ? spot.step % order.length : 0]
  const beat = now ? QUARTER * beatOf(song.bars[now.bar]!.time) : QUARTER
  return (
    <div className="flex flex-col gap-3">
      <Controls>
        <Segmented
          label={now ? `Speed (%): ${Math.round(60 / now.tick / beat)} bpm` : 'Speed (%)'}
          value={speed}
          options={SPEEDS}
          onChange={(s) => onChange({ speed: s })}
        />
        <Toggle
          label={`Loop ${inWords(song, barsOf(song, range))}`}
          checked={loop}
          onChange={(on) => onChange({ loop: on })}
        />
      </Controls>
      <Disclosure label="Sound" summary={soundInWords(play) || 'nothing yet'}>
        {song.tracks.length > 0 && (
          <Group name="Tracks">
            <div role="group" aria-label="Tracks" className="flex flex-wrap gap-x-5">
              {song.tracks.map((t, i) => (
                <Toggle
                  key={i}
                  label={t.name}
                  checked={tracks.includes(i)}
                  onChange={(on) => onChange({ tracks: on ? [...tracks, i] : tracks.filter((x) => x !== i) })}
                />
              ))}
            </div>
          </Group>
        )}
        {song.style && (
          <Group name="Band">
            <BandParts mute={mute} onChange={(m) => onChange({ mute: m })} />
          </Group>
        )}
        <div className="flex flex-wrap gap-x-5">
          <Toggle label="Count-in" checked={countIn} onChange={(on) => onChange({ countIn: on })} />
          <Toggle label="Click" checked={click} onChange={(on) => onChange({ click: on })} />
        </div>
      </Disclosure>
    </div>
  )
}

/** The settings folded below the sheet, for screens where they have no sheet of their own. */
export function TransportFold(props: TransportProps) {
  const { play, range } = props
  const loops = play.loop ? `loops ${inWords(play.song, barsOf(play.song, range))}` : 'no loop'
  const summary = [`${Math.round(play.speed * 100)}%`, loops, soundInWords(play)].filter(Boolean).join(' · ')
  return (
    <Disclosure label="Speed, loop and sound" summary={summary}>
      <TransportSettings {...props} />
    </Disclosure>
  )
}
