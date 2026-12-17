import 'fake-indexeddb/auto'
import { afterAll, describe, expect, it } from 'vitest'
import { db } from './db'
import { pruneTakes, saveTake, starTake } from './recordings'

const DAY = 24 * 3600 * 1000
afterAll(() => db.delete())

describe('saved takes', () => {
  it('saves a take apart from its audio, stars it, and prunes old unstarred middle takes', async () => {
    const audio = { t0: 1, rate: 24000, data: new Int16Array([1, 2, 3]) }
    const ids = []
    for (let i = 0; i < 4; i++)
      ids.push(await saveTake({ exercise: 'create', summary: `take ${i}`, audio, take: { i } }))
    expect(await db.takeAudio.get(ids[0]!)).toMatchObject({ audio: { rate: 24000 }, take: { i: 0 } })
    // Age the first three by 20 days; star the second.
    await db.recordings
      .where('id')
      .anyOf(ids.slice(0, 3))
      .modify((r) => void (r.time -= 20 * DAY))
    await starTake(ids[1]!, true)
    expect(await pruneTakes()).toBe(1)
    expect((await db.recordings.toArray()).map((r) => r.summary)).toEqual(['take 0', 'take 1', 'take 3'])
    expect(await db.takeAudio.get(ids[2]!)).toBeUndefined()
  })
})
