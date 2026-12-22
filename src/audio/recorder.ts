import type { Played, TakeFrame } from '../practice/take'
import { onFrame, onNote, onOnset, onPcm } from './mic'
import { audio } from './pluck'
import { startBacking, type BackingConfig } from './player'

export interface TakeAudio {
  /** Audio-clock time of the first sample, as captured (not moved by the latency). */
  t0: number
  rate: number
  data: Int16Array
}

export interface Recording {
  notes: Played[]
  frames: TakeFrame[]
  audio: TakeAudio
  /** Seconds every time was moved back by. */
  latency: number
}

/** Hops of silence that end a note (about 30 ms). */
const SILENT_HOPS = 3

/**
 * Record a take from the mic: picked notes (timed at the pick, moved back by `latency` so they line up with the
 * band as the player heard it), every analysis hop, and the input itself. Notes count only above `gate()`.
 * `onChange` runs after each new note.
 */
export function startRecording(latency: number, gate: () => number, onChange: (notes: Played[]) => void) {
  const notes: Played[] = []
  const frames: TakeFrame[] = []
  const chunks: { t: number; samples: Float32Array }[] = []
  let rms = 0
  let onset = -Infinity
  let silent = 0
  let open: Played | null = null
  const offFrame = onFrame((f) => {
    rms = f.rms
    const voiced = f.pitch && f.pitch.clarity >= 0.9 ? f.pitch.midi + f.pitch.cents / 100 : null
    frames.push({ t: f.t - latency, rms: f.rms, pitch: voiced, onset: f.onset !== null })
    silent = voiced === null || f.rms < gate() ? silent + 1 : 0
    if (open && silent === SILENT_HOPS) {
      open.end = f.t - latency
      open = null
    }
  })
  const offOnset = onOnset((t) => (onset = t))
  // Frame handlers run before note handlers, so `rms` is the level of the hop that confirmed the note.
  const offNote = onNote((n) => {
    if (rms < gate()) return
    const start = (n.t - onset < 0.08 ? onset : n.t) - latency
    if (open) open.end = start
    open = { midi: n.midi, start, end: start + 0.1 }
    notes.push(open)
    onChange([...notes])
  })
  const offPcm = onPcm((p) => chunks.push(p))
  return {
    stop(): Recording {
      offFrame()
      offOnset()
      offNote()
      offPcm()
      const length = chunks.reduce((s, c) => s + c.samples.length, 0)
      const data = new Int16Array(length)
      let at = 0
      for (const c of chunks) for (const x of c.samples) data[at++] = Math.max(-1, Math.min(1, x)) * 32767
      return {
        notes,
        frames,
        latency,
        audio: { t0: chunks[0]?.t ?? 0, rate: audio().ctx.sampleRate, data },
      }
    },
  }
}

/** Play a take's audio from `time` (on the take's clock) at audio-clock time `start`. */
export function playRecording(rec: Recording, time: number, start: number) {
  const { ctx } = audio()
  const buffer = ctx.createBuffer(1, Math.max(1, rec.audio.data.length), rec.audio.rate)
  const ch = buffer.getChannelData(0)
  rec.audio.data.forEach((x, i) => (ch[i] = x / 32767))
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  // The take's times were moved back by the latency; the audio was not.
  const offset = time + rec.latency - rec.audio.t0
  if (offset >= 0) source.start(start, offset)
  else source.start(start - offset)
  return source
}

/**
 * Play a take back from bar `from` (its time on the take's clock, and its index) with the band re-played under it:
 * the band starts at that bar, and the recording starts where that bar's downbeat was heard. Returns the
 * audio-clock time playback starts and a stop function; calls `onEnd` when the recording runs out.
 */
export function playTake(
  rec: Recording,
  band: BackingConfig,
  from: { index: number; time: number },
  onEnd: () => void,
) {
  const start = audio().ctx.currentTime + 0.15
  const source = playRecording(rec, from.time, start)
  const run = startBacking(() => band, { index: from.index, time: start })
  let stopped = false
  const stop = () => {
    if (stopped) return
    stopped = true
    source.onended = null
    source.stop()
    run.stop()
  }
  source.onended = () => {
    stop()
    onEnd()
  }
  return { start, stop }
}
