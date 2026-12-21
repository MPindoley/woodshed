import { useEffect, useRef, useState } from 'react'
import type { BackingConfig } from '../../audio/player'
import { audio } from '../../audio/pluck'
import { playRecording, playTake, type Recording } from '../../audio/recorder'
import { db, type TakeRecording } from '../../data/db'
import { localDate } from '../../practice/calendar'
import { beforeAfter } from '../../practice/progress'
import { Button } from '../../ui/Button'
import { Icon } from '../../ui/icons'
import { day, drillName } from './format'
import { Reading } from './parts'

/** What a saved take may hold besides its audio: the Solo drill keeps the analysed take, its band and the latency. */
interface Saved {
  take?: { bars?: { index: number; time: number }[] }
  band?: BackingConfig
  latency?: number
}

/**
 * Play a saved take: with its band re-played under it when it kept one, else the audio alone. Returns a stop
 * function, or null when the audio is gone.
 */
async function play(id: number, onEnd: () => void) {
  const data = await db.takeAudio.get(id)
  if (!data) return null
  const saved = (data.take ?? {}) as Saved
  const rec: Recording = { notes: [], frames: [], audio: data.audio, latency: saved.latency ?? 0 }
  const bar = saved.take?.bars?.[0]
  if (saved.band && bar) return playTake(rec, saved.band, bar, onEnd).stop
  // From the first sample: playRecording counts its offset from the take's clock, moved back by the latency.
  const source = playRecording(rec, rec.audio.t0 - rec.latency, audio().ctx.currentTime + 0.05)
  source.onended = onEnd
  return () => {
    source.onended = null
    source.stop()
  }
}

function Side(props: {
  label: string
  take: TakeRecording
  playing: boolean
  gone: boolean
  onPlay: () => void
}) {
  const { label, take, playing, gone, onPlay } = props
  return (
    <div className="flex flex-col items-start gap-2">
      <p>
        <span className="font-extrabold">{label}</span>{' '}
        <span className="text-muted">{day(localDate(take.time))}</span>
      </p>
      <p className="text-base text-muted">{take.summary}</p>
      {gone ? (
        <p className="text-base">The audio for this take is no longer saved.</p>
      ) : (
        <Button
          size="sm"
          icon={<Icon name={playing ? 'stop' : 'play'} size={16} />}
          aria-label={`${playing ? 'Stop' : 'Play'} the ${label.toLowerCase()} take, ${day(localDate(take.time))}`}
          onClick={onPlay}
        >
          {playing ? 'Stop' : 'Play'}
        </Button>
      )}
    </div>
  )
}

/** Each drill's first and latest saved take side by side, each playable. */
export function Takes({ takes }: { takes: TakeRecording[] }) {
  const [playing, setPlaying] = useState<number | null>(null)
  const [gone, setGone] = useState<Set<number>>(new Set())
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  const toggle = async (id: number) => {
    stop.current?.()
    stop.current = null
    if (playing === id) return setPlaying(null)
    setPlaying(id)
    const s = await play(id, () => {
      stop.current = null
      setPlaying((p) => (p === id ? null : p))
    }).catch((e: unknown) => {
      console.warn('Could not play the take', e)
      return null
    })
    if (!s) {
      setGone((g) => new Set(g).add(id))
      setPlaying(null)
    } else stop.current = s
  }

  const side = (label: string, t: TakeRecording) => (
    <Side
      label={label}
      take={t}
      playing={playing === t.id}
      gone={gone.has(t.id!)}
      onPlay={() => void toggle(t.id!)}
    />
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
            <h3 className="font-extrabold">{drillName(p.exercise)}</h3>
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
