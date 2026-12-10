import { Dexie, type EntityTable } from 'dexie'

/** One graded try at one drill item. */
export interface Attempt {
  id?: number
  /** Which drill, e.g. 'triads-find', 'notes-find'. */
  exercise: string
  /** What was asked, in words, e.g. 'C major, root position, strings 2-3-4'. */
  item: string
  /** Date.now() when graded. */
  time: number
  result: 'pass' | 'miss'
  /** Passed by the mic, or graded by the player. */
  source: 'mic' | 'self'
  cents?: number
  ms?: number
  bpm?: number
}

/** Practice data, on this device only (IndexedDB). */
export const db = new Dexie('woodshed') as Dexie & { attempts: EntityTable<Attempt, 'id'> }
db.version(1).stores({ attempts: '++id, [exercise+time]' })

export async function saveAttempt(a: Omit<Attempt, 'id' | 'time'> & { time?: number }) {
  await db.attempts.add({ time: Date.now(), ...a })
}

export function recentAttempts(exercise: string, days: number, now = Date.now()) {
  return db.attempts
    .where('[exercise+time]')
    .between([exercise, now - days * 24 * 3600 * 1000], [exercise, now], true, true)
    .toArray()
}

/** Every attempt as JSON, for a backup the player keeps (import comes in Phase 9). */
export async function exportJson() {
  const attempts = await db.attempts.orderBy('id').toArray()
  return JSON.stringify(
    { app: 'woodshed', version: 1, exported: new Date().toISOString(), attempts },
    null,
    2,
  )
}

/** Ask the browser not to evict practice data under storage pressure (it may still say no). */
export function persistStorage() {
  return navigator.storage?.persist?.() ?? Promise.resolve(false)
}
