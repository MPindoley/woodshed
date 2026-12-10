import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db, exportJson, recentAttempts, saveAttempt } from './db'

const DAY = 24 * 3600 * 1000

describe('saved attempts', () => {
  it('round-trips attempts, reads the last 7 days per exercise, and exports everything', async () => {
    const now = Date.now()
    await saveAttempt({
      exercise: 'triads-find',
      item: 'C major, root position, strings 2-3-4',
      result: 'pass',
      source: 'mic',
      cents: 4,
    })
    await saveAttempt({
      exercise: 'triads-find',
      item: 'D minor, 1st inversion, strings 1-2-3',
      result: 'miss',
      source: 'self',
    })
    await saveAttempt({
      exercise: 'triads-find',
      item: 'old',
      result: 'pass',
      source: 'self',
      time: now - 8 * DAY,
    })
    await saveAttempt({
      exercise: 'notes-find',
      item: 'F# on string 3',
      result: 'pass',
      source: 'mic',
      ms: 1800,
    })

    const week = await recentAttempts('triads-find', 7, now + 1000)
    expect(week.map((a) => a.result)).toEqual(['pass', 'miss'])
    expect(week[0]).toMatchObject({ source: 'mic', cents: 4 })

    const dump = JSON.parse(await exportJson())
    expect(dump.app).toBe('woodshed')
    expect(dump.attempts).toHaveLength(4)
    expect(dump.attempts.find((a: { ms?: number }) => a.ms === 1800).item).toBe('F# on string 3')
    await db.delete()
  })
})
