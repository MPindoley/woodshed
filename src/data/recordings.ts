import type { TakeAudio } from '../audio/recorder'
import { toDrop } from '../practice/retention'
import { attemptContext, db } from './db'

/** Saved takes are resampled to this rate: plenty for a guitar heard through a mic, half the room of 48 kHz. */
const RATE = 24000

/** The take's audio at `rate` Hz (unchanged when it is already at or below it). */
export async function resample(a: TakeAudio, rate = RATE): Promise<TakeAudio> {
  if (a.rate <= rate || !a.data.length) return a
  const ctx = new OfflineAudioContext(1, Math.ceil((a.data.length * rate) / a.rate), rate)
  const buffer = ctx.createBuffer(1, a.data.length, a.rate)
  const ch = buffer.getChannelData(0)
  a.data.forEach((x, i) => (ch[i] = x / 32767))
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  source.start()
  const out = (await ctx.startRendering()).getChannelData(0)
  return { t0: a.t0, rate, data: Int16Array.from(out, (x) => Math.max(-1, Math.min(1, x)) * 32767) }
}

/** Save a take (its audio resampled); returns its id. */
export async function saveTake(t: { exercise: string; summary: string; audio: TakeAudio; take: unknown }) {
  // Read before the wait: a take saved as the session ends still belongs to it.
  const { session } = attemptContext
  const audio = await resample(t.audio)
  return db.transaction('rw', db.recordings, db.takeAudio, async () => {
    // An auto-increment key: always set once added.
    const id = (await db.recordings.add({
      exercise: t.exercise,
      summary: t.summary,
      time: Date.now(),
      starred: false,
      ...(session !== undefined && { session }),
    }))!
    await db.takeAudio.add({ id, audio, take: t.take })
    return id
  })
}

export const starTake = (id: number, starred: boolean) => db.recordings.update(id, { starred })

/** Drop old unstarred takes, keeping each drill's first and latest (see `toDrop`). */
export async function pruneTakes(now = Date.now()) {
  const takes = await db.recordings.toArray()
  const ids = toDrop(
    takes.flatMap((t) => (t.id === undefined ? [] : [{ ...t, id: t.id }])),
    now,
  )
  if (ids.length)
    await db.transaction('rw', db.recordings, db.takeAudio, () =>
      Promise.all([db.recordings.bulkDelete(ids), db.takeAudio.bulkDelete(ids)]),
    )
  return ids.length
}
