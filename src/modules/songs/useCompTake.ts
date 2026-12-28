import { useEffect, useRef, useState } from 'react'
import { onFrame, onOnset, onStrum, useMic } from '../../audio/mic'
import { audio } from '../../audio/pluck'
import { playRecording, startRecording, type Recording } from '../../audio/recorder'
import { STYLES, type StyleId } from '../../audio/styles'
import { saveAttempt } from '../../data/db'
import { saveTake } from '../../data/recordings'
import { compSpans, judgeComp, spansHearing, type CompResult, type CompRun } from '../../practice/comp'
import { timeline, type Song } from '../../theory/song'
import type { Key } from '../../theory/types'
import { useSettings } from '../../ui/settings'
import { gateAbove, measureFloor } from '../ear/listen'
import { beatOf } from './loop'
import { useSong } from './useSong'

/** A run played to its end. */
export interface CompDone {
  bpm: number
  run: CompRun
  /** Per chord of the run: the mic heard it. */
  heard: readonly boolean[]
  /** Both null when the mic was off. */
  result: CompResult | null
  rec: Recording | null
  graded: 'pass' | 'miss' | null
}

/** The band without its keys: he is the keys. */
const MUTE = { drums: false, bass: false, keys: true }
/** An attack's loudest moment comes within this many seconds of it. */
const ATTACK = 0.06
const warn = (e: unknown) => console.warn('Could not save', e)

/**
 * One pass through `order` with the band, heard by the mic: each chord as it is heard, then the run judged, recorded and
 * saved. The mic can pass a run; otherwise `grade` is the player's. `listen` plays the last run back over the same band.
 */
export function useCompTake(props: {
  song: Song & { style: StyleId }
  order: readonly number[]
  /** In the beats he counts: dotted quarters in 6/8. */
  bpm: number
  from: Key
  exercise: string
  /** What was played, in words, for the journal. */
  item: string
}) {
  const { song, order, bpm, from, exercise, item } = props
  const latencyMs = useSettings((s) => s.latencyMs)
  /** From Start until its result is up. */
  const [running, setRunning] = useState(false)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState<readonly boolean[]>([])
  const [done, setDone] = useState<CompDone | null>(null)
  const speed = ((listening && done ? done.bpm : bpm) * beatOf(song.bars[order[0]!]!.time)) / song.bpm
  const player = useSong({
    song,
    order,
    loop: false,
    speed,
    tracks: [],
    mute: MUTE,
    click: false,
    countIn: true,
  })
  const { playing } = player

  const save = (d: CompDone, ok: boolean, source: 'mic' | 'self') => {
    const { result } = d
    const ms = latencyMs !== null && result ? result.ms : null
    saveAttempt({
      exercise,
      item,
      result: ok ? 'pass' : 'miss',
      source,
      bpm: d.bpm,
      ...(ms !== null && { ms }),
    }).catch(warn)
    setDone({ ...d, graded: ok ? 'pass' : 'miss' })
  }

  /** The band has started (its count-in is scheduled): record and listen until it stops. */
  const record = () => {
    const { ctx } = audio()
    const count = player.bars()[0]!
    const t0 = count.time + count.length
    const line = timeline(song, order, speed)
    const run: CompRun = {
      song,
      order,
      from,
      style: STYLES[song.style],
      bars: [count, ...line.map(({ start, length }, index) => ({ index, time: t0 + start, length }))],
    }
    const end = t0 + line.at(-1)!.start + line.at(-1)!.length
    const spans = compSpans(run)
    const got = spans.map(() => false)
    const mic = useMic.getState().status === 'on'
    const latency = latencyMs !== null ? latencyMs / 1000 : (ctx.outputLatency || 0) + ctx.baseLatency
    const hits: { t: number; loud: number }[] = []
    let gate = 0
    // The quiet moments of the count-in set the level a strum must clear.
    if (mic) void measureFloor(1000, 0.1).then((floor) => (gate = gateAbove(floor)))
    const recorder = mic
      ? startRecording(
          latency,
          () => 0,
          () => {},
        )
      : null
    const offs = mic
      ? [
          onOnset((t) => hits.push({ t: t - latency, loud: 0 })),
          onFrame((f) => {
            const hit = hits.at(-1)
            if (hit && f.t - latency - hit.t < ATTACK) hit.loud = Math.max(hit.loud, f.rms)
          }),
          onStrum((s) => {
            const now = spansHearing(spans, { t: s.t - latency, semis: s.semis }, got)
            for (const i of now) got[i] = true
            if (now.length) setHeard([...got])
          }, true),
        ]
      : []
    return () => {
      offs.forEach((off) => off())
      setRunning(false)
      const rec = recorder?.stop() ?? null
      if (ctx.currentTime < end) return setHeard([]) // stopped early, by → or a hidden page: no run
      const loud = hits.filter((h) => h.loud >= gate).map((h) => h.t)
      const result = rec && judgeComp(run, { heard: got, hits: loud }, latencyMs !== null)
      const d: CompDone = { bpm, run, heard: got, result, rec, graded: null }
      setDone(d)
      if (!rec || !result) return
      saveTake({
        exercise,
        summary: `${heardWords(result)}, at ${bpm} bpm.`,
        audio: rec.audio,
        take: { latency: rec.latency, heard: got },
      }).catch(warn)
      if (result.pass) save(d, true, 'mic')
    }
  }
  /** The last run over the band played again: both from their first bar. */
  const playBack = () => {
    const count = player.bars()[0]!
    const source = playRecording(done!.rec!, done!.run.bars[1]!.time, count.time + count.length)
    return () => {
      source.stop()
      setListening(false)
    }
  }

  const begin = useRef<() => () => void>(record)
  useEffect(() => {
    begin.current = listening ? playBack : record
  })
  // `listening` too: a new run may start while the last one plays back.
  useEffect(() => (playing ? begin.current() : undefined), [playing, listening])

  return {
    spot: player.spot,
    running,
    listening,
    heard,
    done,
    start: () => {
      setDone(null)
      setHeard([])
      setListening(false)
      setRunning(true)
      player.play()
    },
    stop: player.stop,
    listen: () => {
      setListening(true)
      player.play()
    },
    grade: (ok: boolean) => {
      player.stop()
      if (done) save(done, ok, 'self')
    },
  }
}

/** "Heard 7 of 8 chords, 40 of 48 strums on time": what the mic can say of a run. */
export function heardWords({ chords, of, strums, onTime }: CompResult) {
  const time =
    onTime === null || !strums ? `${strums || 'no'} strums` : `${onTime} of ${strums} strums on time`
  return `Heard ${chords} of ${of} chords, ${time}`
}
