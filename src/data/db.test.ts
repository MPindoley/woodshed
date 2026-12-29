import 'fake-indexeddb/auto'
import { Dexie } from 'dexie'
import { afterAll, describe, expect, it } from 'vitest'
import { SONG } from '../theory/song.fixture'
import {
  attemptContext,
  canSave,
  db,
  exportJson,
  type OwnLick,
  onAttempt,
  practicedDates,
  recentAttempts,
  saveAttempt,
  saveSession,
  weekNumbers,
} from './db'

const DAY = 24 * 3600 * 1000

afterAll(() => db.delete())

describe('saved practice', () => {
  it('keeps version 1 attempts when the database moves to version 2', async () => {
    const old = new Dexie('woodshed')
    old.version(1).stores({ attempts: '++id, [exercise+time]' })
    await old
      .table('attempts')
      .add({ exercise: 'notes-find', item: 'C on string 1', time: 1, result: 'pass', source: 'self' })
    old.close()
    expect(await db.attempts.toArray()).toMatchObject([{ item: 'C on string 1' }])
    expect(await db.sessions.count()).toBe(0)
    await db.attempts.clear()
  })

  it('turns the stages of version 4 into levels', async () => {
    await db.delete()
    const old = new Dexie('woodshed')
    old.version(4).stores({ sessions: '++id, date', licks: 'id, time' })
    await old.table('sessions').bulkAdd([{ date: '2026-12-20', placed: 4 }, { date: '2026-12-21' }])
    await old.table('licks').add({ id: 'own-1', time: 1, stage: 7 })
    old.close()
    await db.open()
    expect((await db.sessions.toArray()).map((s) => s.placed)).toEqual([3, undefined])
    expect(await db.licks.toArray()).toEqual([{ id: 'own-1', time: 1, level: 8 }])
    await Promise.all([db.sessions.clear(), db.licks.clear()])
  })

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
    await saveSession({ date: '2026-12-10', started: now, length: 20, blocks: [{ id: 'tune', seconds: 60 }] })

    const week = await recentAttempts('triads-find', 7, now + 1000)
    expect(week.map((a) => a.result)).toEqual(['pass', 'miss'])
    expect(week[0]).toMatchObject({ source: 'mic', cents: 4 })

    const own: OwnLick = {
      ...{ id: 'own-1', title: 'Mine', style: 'blues', tonic: 'A', scale: 'blues', tab: '', techniques: [] },
      ...{ fits: '1-7', difficulty: 1, level: 2, own: true, time: now },
    }
    await db.licks.add(own)
    await db.songs.add(SONG)
    const workshop = { last: null, views: {}, drafts: { new: { title: 'Half', text: '1 4' } } }
    const text = await exportJson({ level: 2, set: () => {} }, workshop)
    expect(text).not.toContain('\n')
    const dump = JSON.parse(text)
    expect(dump.songs).toEqual([SONG])
    expect(dump.workshop).toEqual(workshop)
    expect(dump.licks).toMatchObject([{ id: 'own-1', own: true }])
    expect(dump.app).toBe('woodshed')
    expect(dump.attempts).toHaveLength(4)
    expect(dump.attempts.find((a: { ms?: number }) => a.ms === 1800).item).toBe('F# on string 3')
    expect(dump.sessions).toMatchObject([{ date: '2026-12-10' }])
    expect(dump.settings).toEqual({ level: 2 })
    await Promise.all([db.attempts.clear(), db.sessions.clear(), db.licks.clear(), db.songs.clear()])
  })

  it('saves a session block by block, and counts a day with a session or any attempt as practiced', async () => {
    const started = new Date(2026, 11, 9, 7, 30).getTime()
    const tune = { id: 'tune', seconds: 60 }
    const id = await saveSession({ date: '2026-12-09', started, length: 20, blocks: [tune] })
    await saveSession({
      id,
      date: '2026-12-09',
      started,
      length: 20,
      blocks: [tune, { id: 'groove', seconds: 300 }],
      rating: 4,
      note: 'Steady at 90',
    })
    expect(await db.sessions.toArray()).toMatchObject([{ id, rating: 4, blocks: [tune, { id: 'groove' }] }])

    const late = new Date(2026, 11, 10, 23, 30).getTime()
    await saveAttempt({ exercise: 'notes-find', item: 'E', result: 'miss', source: 'self', time: late })
    await saveAttempt({
      exercise: 'notes-find',
      item: 'E',
      result: 'pass',
      source: 'self',
      time: started - 30 * DAY,
    })
    const dates = await practicedDates(new Date(2026, 11, 1).getTime())
    expect([...dates].sort()).toEqual(['2026-12-09', '2026-12-10'])
    await Promise.all([db.attempts.clear(), db.sessions.clear()])
  })

  it("sums up the week: find-the-note median time and the triad drills' hit rate", async () => {
    const now = Date.now()
    const note = (result: 'pass' | 'miss', ms?: number) =>
      saveAttempt({ exercise: 'notes-find', item: 'G on string 2', result, source: ms ? 'mic' : 'self', ms })
    await Promise.all([
      note('pass', 1000),
      note('pass', 3000),
      note('pass', 2000),
      note('pass'),
      note('miss'),
    ])
    const triad = (exercise: string, result: 'pass' | 'miss', time = now) =>
      saveAttempt({ exercise, item: 'C', result, source: 'self', time })
    await triad('triads-find', 'pass')
    await triad('triads-climb', 'miss')
    await triad('triads-progression', 'pass')
    await triad('triads-find', 'pass', now - 8 * DAY)

    expect(await weekNumbers(now + 1000)).toEqual({
      notes: { found: 4, medianMs: 2000 },
      triads: { right: 2, total: 3 },
    })
    await db.attempts.clear()
    expect(await weekNumbers()).toEqual({
      notes: { found: 0, medianMs: null },
      triads: { right: 0, total: 0 },
    })
  })

  it('stamps the running session and hint level on each attempt, and tells listeners', async () => {
    const heard: string[] = []
    const off = onAttempt((a) => heard.push(`${a.exercise} ${a.session} ${a.hint}`))
    attemptContext.session = 7
    attemptContext.hint = 'dots'
    await saveAttempt({ exercise: 'triads-climb', item: 'C', result: 'pass', source: 'self' })
    delete attemptContext.session
    delete attemptContext.hint
    off()
    await saveAttempt({ exercise: 'notes-find', item: 'C', result: 'pass', source: 'self' })
    expect(heard).toEqual(['triads-climb 7 dots'])
    expect(await db.attempts.toArray()).toMatchObject([
      { exercise: 'triads-climb', session: 7, hint: 'dots' },
      { exercise: 'notes-find' },
    ])
    expect((await db.attempts.toArray())[1]).not.toHaveProperty('session')
    await db.attempts.clear()
  })

  it('knows whether the browser keeps practice data, and leaves nothing behind', async () => {
    expect(await canSave()).toBe(true)
    expect(await db.cards.count()).toBe(0)
    db.close() // as when the browser refuses the database
    expect(await canSave()).toBe(false)
    await db.open()
  })

  it('does not count a session that ended before its first block as a practiced day', async () => {
    const now = Date.now()
    await saveSession({ date: '2026-12-01', started: now, length: 20, blocks: [] })
    expect(await practicedDates(0)).not.toContain('2026-12-01')
    await db.sessions.clear()
  })
})
